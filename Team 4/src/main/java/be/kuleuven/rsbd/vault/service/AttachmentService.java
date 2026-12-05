package be.kuleuven.rsbd.vault.service;

import be.kuleuven.rsbd.vault.domain.model.Attachment;
import be.kuleuven.rsbd.vault.domain.model.BlobReference;
import be.kuleuven.rsbd.vault.domain.model.Note;
import be.kuleuven.rsbd.vault.domain.model.UserAccount;
import be.kuleuven.rsbd.vault.domain.repository.AttachmentRepository;
import be.kuleuven.rsbd.vault.domain.repository.BlobReferenceRepository;
import be.kuleuven.rsbd.vault.domain.repository.NoteRepository;
import be.kuleuven.rsbd.vault.engine.acl.PermissionGraphEvaluator;
import be.kuleuven.rsbd.vault.engine.storage.ArchiveManifestValidator;
import be.kuleuven.rsbd.vault.engine.storage.VaultBlobStorageEngine;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Service
public class AttachmentService {

    private final AttachmentRepository attachmentRepository;
    private final BlobReferenceRepository blobReferenceRepository;
    private final NoteRepository noteRepository;
    private final PermissionGraphEvaluator permissionEvaluator;
    private final ArchiveManifestValidator manifestValidator;
    private final VaultBlobStorageEngine blobStorageEngine;
    private final VaultUserService vaultUserService;

    public AttachmentService(AttachmentRepository attachmentRepository,
                             BlobReferenceRepository blobReferenceRepository,
                             NoteRepository noteRepository,
                             PermissionGraphEvaluator permissionEvaluator,
                             ArchiveManifestValidator manifestValidator,
                             VaultBlobStorageEngine blobStorageEngine,
                             VaultUserService vaultUserService) {
        this.attachmentRepository = attachmentRepository;
        this.blobReferenceRepository = blobReferenceRepository;
        this.noteRepository = noteRepository;
        this.permissionEvaluator = permissionEvaluator;
        this.manifestValidator = manifestValidator;
        this.blobStorageEngine = blobStorageEngine;
        this.vaultUserService = vaultUserService;
    }

    @Transactional
    public Attachment uploadAttachment(Long actingUserId, String noteUuid, MultipartFile file) throws IOException {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("Uploaded file cannot be empty");
        }
        Note note = noteRepository.findByNoteUuidWithOwner(noteUuid)
                .orElseThrow(() -> new SecurityException("Note not found"));
        if (!permissionEvaluator.canWrite(actingUserId, note)) {
            throw new SecurityException("Write permission required to upload attachments");
        }

        byte[] bytes = file.getBytes();
        if (bytes.length == 0) {
            throw new IllegalArgumentException("Uploaded file cannot be empty");
        }
        String safeFilename = manifestValidator.sanitizeDisplayFilename(file.getOriginalFilename());
        String safeContentType = manifestValidator.validateContentType(file.getContentType());

        String sha256 = blobStorageEngine.computeSha256Hex(bytes);
        String storageKey = blobStorageEngine.sharedStorageKey(sha256);

        // Deduplicate identical bytes: reuse the shared physical blob and bump its
        // reference count, otherwise store it once and start a new reference.
        Optional<BlobReference> existing = blobReferenceRepository.findByStorageKey(storageKey);
        if (existing.isPresent()) {
            BlobReference ref = existing.get();
            ref.setRefCount(ref.getRefCount() + 1);
            blobReferenceRepository.save(ref);
        } else {
            blobStorageEngine.writeSharedBlobIfAbsent(storageKey, bytes);
            blobReferenceRepository.save(new BlobReference(storageKey, sha256, 1, bytes.length));
        }

        Attachment attachment = new Attachment(
                UUID.randomUUID().toString(),
                note,
                note.getOwner(),
                safeFilename,
                safeContentType,
                bytes.length,
                storageKey,
                sha256
        );
        Attachment saved = attachmentRepository.save(attachment);

        UserAccount actor = vaultUserService.requireUser(actingUserId);
        vaultUserService.recordAudit(actor.getUsername(), "ATTACHMENT_UPLOADED", saved.getAttachmentUuid(), "Uploaded attachment: " + safeFilename);
        return saved;
    }

    @Transactional(readOnly = true)
    public List<Attachment> listAttachmentsForNote(Long requestingUserId, Note note) {
        if (!permissionEvaluator.canRead(requestingUserId, note)) {
            throw new SecurityException("Access denied to note attachments");
        }
        return attachmentRepository.findAllByNoteId(note.getId());
    }

    @Transactional(readOnly = true)
    public DownloadedAttachment downloadAttachment(Long requestingUserId, String attachmentUuid) throws IOException {
        Attachment attachment = attachmentRepository.findByAttachmentUuidWithNoteAndOwner(attachmentUuid)
                .orElseThrow(() -> new SecurityException("Attachment not found"));

        if (!permissionEvaluator.canRead(requestingUserId, attachment.getNote())) {
            throw new SecurityException("Access denied to requested attachment");
        }

        byte[] content = blobStorageEngine.readBlob(attachment.getOwner().getId(), attachment.getStorageKey());
        return new DownloadedAttachment(
                attachment.getOriginalFilename(),
                attachment.getContentType(),
                content
        );
    }

    @Transactional
    public void deleteAttachment(Long actingUserId, String attachmentUuid) {
        Attachment attachment = attachmentRepository.findByAttachmentUuidWithNoteAndOwner(attachmentUuid)
                .orElseThrow(() -> new SecurityException("Attachment not found"));

        if (!permissionEvaluator.canWrite(actingUserId, attachment.getNote())) {
            throw new SecurityException("Insufficient permissions to delete attachment");
        }

        String storageKey = attachment.getStorageKey();
        attachmentRepository.delete(attachment);

        if (storageKey != null && storageKey.startsWith("shared/")) {
            // Release this attachment's reference and reclaim the shared blob once unused.
            Optional<BlobReference> existing = blobReferenceRepository.findByStorageKey(storageKey);
            if (existing.isPresent()) {
                BlobReference ref = existing.get();
                int remaining = ref.getRefCount() - 1;
                if (remaining <= 0) {
                    blobStorageEngine.deleteSharedBlob(storageKey);
                    blobReferenceRepository.delete(ref);
                } else {
                    ref.setRefCount(remaining);
                    blobReferenceRepository.save(ref);
                }
            }
        } else {
            blobStorageEngine.deleteBlobIfPresent(attachment.getOwner().getId(), storageKey);
        }

        UserAccount actor = vaultUserService.requireUser(actingUserId);
        vaultUserService.recordAudit(actor.getUsername(), "ATTACHMENT_DELETED", attachmentUuid, "Deleted attachment");
    }

    public record DownloadedAttachment(String filename, String contentType, byte[] data) {
    }
}
