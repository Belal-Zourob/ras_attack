package be.kuleuven.rsbd.vault.service;

import be.kuleuven.rsbd.vault.domain.model.Attachment;
import be.kuleuven.rsbd.vault.domain.model.Note;
import be.kuleuven.rsbd.vault.domain.model.UserAccount;
import be.kuleuven.rsbd.vault.domain.model.Vault;
import be.kuleuven.rsbd.vault.domain.repository.AttachmentRepository;
import be.kuleuven.rsbd.vault.domain.repository.NoteRepository;
import be.kuleuven.rsbd.vault.engine.crypto.BackupArchiveSerializer;
import be.kuleuven.rsbd.vault.engine.sanitizer.SanitizerPipeline;
import be.kuleuven.rsbd.vault.engine.storage.ArchiveManifestValidator;
import be.kuleuven.rsbd.vault.engine.storage.BlobDeduplicationIndex;
import be.kuleuven.rsbd.vault.engine.storage.VaultBlobStorageEngine;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.IOException;
import java.security.GeneralSecurityException;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

@Service
public class BackupRestoreService {

    public static final String STANDARD_POLICY_BANNER =
            "CIPHERVAULT-BACKUP-SPEC-1.0;CIPHER=AES-256-GCM;KDF=PBKDF2-HMAC-SHA256-600000;MODE=HIGH_ASSURANCE";

    private final NoteRepository noteRepository;
    private final AttachmentRepository attachmentRepository;
    private final VaultUserService vaultUserService;
    private final BackupArchiveSerializer archiveSerializer;
    private final SanitizerPipeline sanitizerPipeline;
    private final ArchiveManifestValidator manifestValidator;
    private final BlobDeduplicationIndex deduplicationIndex;
    private final VaultBlobStorageEngine blobStorageEngine;

    public BackupRestoreService(NoteRepository noteRepository,
                                AttachmentRepository attachmentRepository,
                                VaultUserService vaultUserService,
                                BackupArchiveSerializer archiveSerializer,
                                SanitizerPipeline sanitizerPipeline,
                                ArchiveManifestValidator manifestValidator,
                                BlobDeduplicationIndex deduplicationIndex,
                                VaultBlobStorageEngine blobStorageEngine) {
        this.noteRepository = noteRepository;
        this.attachmentRepository = attachmentRepository;
        this.vaultUserService = vaultUserService;
        this.archiveSerializer = archiveSerializer;
        this.sanitizerPipeline = sanitizerPipeline;
        this.manifestValidator = manifestValidator;
        this.deduplicationIndex = deduplicationIndex;
        this.blobStorageEngine = blobStorageEngine;
    }

    @Transactional
    public byte[] exportEncryptedBackup(Long ownerUserId, String backupPassphrase) throws IOException {
        UserAccount owner = vaultUserService.requireUser(ownerUserId);
        Vault vault = vaultUserService.requireOrProvisionVault(ownerUserId);

        List<Note> ownedNotes = noteRepository.findAllByOwnerIdOrderByPinnedDescUpdatedAtDesc(ownerUserId);
        List<BackupArchiveSerializer.ExportedNoteRecord> exportedNotes = new ArrayList<>();
        List<BackupArchiveSerializer.ExportedAttachmentRecord> exportedAttachments = new ArrayList<>();

        for (Note note : ownedNotes) {
            exportedNotes.add(new BackupArchiveSerializer.ExportedNoteRecord(
                    note.getNoteUuid(),
                    note.getTitle(),
                    note.getRawContent(),
                    note.getTags(),
                    note.getClassification(),
                    note.isPinned()
            ));

            List<Attachment> noteAttachments = attachmentRepository.findAllByNoteId(note.getId());
            for (Attachment att : noteAttachments) {
                byte[] blobData = blobStorageEngine.readBlob(ownerUserId, att.getStorageKey());
                exportedAttachments.add(new BackupArchiveSerializer.ExportedAttachmentRecord(
                        att.getAttachmentUuid(),
                        note.getNoteUuid(),
                        att.getOriginalFilename(),
                        att.getContentType(),
                        att.getSha256Checksum(),
                        att.getStorageKey(),
                        blobData
                ));
            }
        }

        BackupArchiveSerializer.DiagnosticManifestSection manifest =
                new BackupArchiveSerializer.DiagnosticManifestSection(
                        "CVBK-1.0",
                        owner.getUsername(),
                        vault.getVaultUuid(),
                        exportedNotes.size(),
                        exportedAttachments.size(),
                        STANDARD_POLICY_BANNER
                );

        BackupArchiveSerializer.VaultBackupPayload payload =
                new BackupArchiveSerializer.VaultBackupPayload(exportedNotes, exportedAttachments);

        byte[] archiveBytes = archiveSerializer.serializeEncryptedArchive(
                vault.getVaultUuid(),
                backupPassphrase,
                manifest,
                payload
        );

        vaultUserService.recordAudit(owner.getUsername(), "VAULT_BACKUP_EXPORTED", vault.getVaultUuid(),
                "Exported " + exportedNotes.size() + " notes and " + exportedAttachments.size() + " attachments");
        return archiveBytes;
    }

    @Transactional
    public RestoreSummary importEncryptedBackup(Long ownerUserId,
                                                byte[] archiveBytes,
                                                String backupPassphrase) throws IOException, GeneralSecurityException {
        if (archiveBytes == null || archiveBytes.length == 0) {
            throw new IllegalArgumentException("Backup archive file is empty");
        }
        UserAccount owner = vaultUserService.requireUser(ownerUserId);
        Vault vault = vaultUserService.requireOrProvisionVault(ownerUserId);

        BackupArchiveSerializer.DecryptedBackupContainer container =
                archiveSerializer.deserializeEncryptedArchive(archiveBytes, backupPassphrase);

        BackupArchiveSerializer.VaultBackupPayload payload = container.payload();
        Map<String, Note> importedNotesByOriginalUuid = new HashMap<>();
        int restoredNotes = 0;
        int restoredAttachments = 0;

        if (payload.notes() != null) {
            for (BackupArchiveSerializer.ExportedNoteRecord record : payload.notes()) {
                if (record.title() == null || record.title().isBlank()) {
                    continue;
                }
                String safeTitle = record.title().trim();
                if (safeTitle.length() > 200) {
                    safeTitle = safeTitle.substring(0, 200);
                }
                String safeRaw = record.rawContent() != null ? record.rawContent() : "";
                String sanitizedHtml = sanitizerPipeline.sanitize(safeRaw);
                String safeTags = record.tags() != null ? record.tags().replaceAll("[^a-zA-Z0-9,_\\- ]", "") : "";
                String safeClass = record.classification() != null ? record.classification() : "CONFIDENTIAL";

                Optional<Note> existingOwned = (record.noteUuid() != null && !record.noteUuid().isBlank())
                        ? noteRepository.findByNoteUuidAndOwnerId(record.noteUuid(), ownerUserId)
                        : Optional.empty();

                Note targetNote;
                if (existingOwned.isPresent()) {
                    targetNote = existingOwned.get();
                    targetNote.setTitle(safeTitle);
                    targetNote.setRawContent(safeRaw);
                    targetNote.setSanitizedHtml(sanitizedHtml);
                    targetNote.setTags(safeTags);
                    targetNote.setClassification(safeClass);
                    targetNote.setPinned(record.pinned());
                    targetNote.setUpdatedAt(Instant.now());
                } else {
                    targetNote = new Note(
                            UUID.randomUUID().toString(),
                            vault,
                            owner,
                            safeTitle,
                            safeRaw,
                            sanitizedHtml,
                            safeTags,
                            safeClass
                    );
                    targetNote.setPinned(record.pinned());
                }
                Note savedNote = noteRepository.save(targetNote);
                if (record.noteUuid() != null) {
                    importedNotesByOriginalUuid.put(record.noteUuid(), savedNote);
                }
                restoredNotes++;
            }
        }

        if (payload.attachments() != null) {
            for (BackupArchiveSerializer.ExportedAttachmentRecord attRecord : payload.attachments()) {
                Note parentNote = importedNotesByOriginalUuid.get(attRecord.parentNoteUuid());
                if (parentNote == null) {
                    continue;
                }

                manifestValidator.validateStorageReferenceKey(attRecord.storageReferenceKey());
                String safeFilename = manifestValidator.sanitizeDisplayFilename(attRecord.originalFilename());
                String safeContentType = manifestValidator.validateContentType(attRecord.contentType());

                String storageKey;
                String checksum;
                long byteSize;

                Optional<String> existingOwnerBlobKey = deduplicationIndex.resolveExistingOwnerStorageKey(
                        ownerUserId,
                        attRecord.sha256Checksum(),
                        attRecord.storageReferenceKey()
                );

                if (existingOwnerBlobKey.isPresent() && attRecord.fileData() != null) {
                    storageKey = existingOwnerBlobKey.get();
                    checksum = blobStorageEngine.computeSha256Hex(attRecord.fileData());
                    byteSize = attRecord.fileData().length;
                } else if (attRecord.fileData() != null && attRecord.fileData().length > 0) {
                    VaultBlobStorageEngine.StoredBlobMetadata stored =
                            blobStorageEngine.storeNewBlob(ownerUserId, attRecord.fileData());
                    storageKey = stored.storageKey();
                    checksum = stored.sha256Checksum();
                    byteSize = stored.byteSize();
                } else {
                    continue;
                }

                Attachment restoredAttachment = new Attachment(
                        UUID.randomUUID().toString(),
                        parentNote,
                        owner,
                        safeFilename,
                        safeContentType,
                        byteSize,
                        storageKey,
                        checksum
                );
                attachmentRepository.save(restoredAttachment);
                restoredAttachments++;
            }
        }

        vaultUserService.recordAudit(owner.getUsername(), "VAULT_BACKUP_RESTORED", vault.getVaultUuid(),
                "Restored " + restoredNotes + " notes and " + restoredAttachments + " attachments");
        return new RestoreSummary(restoredNotes, restoredAttachments);
    }

    public record RestoreSummary(int restoredNotesCount, int restoredAttachmentsCount) {
    }
}
