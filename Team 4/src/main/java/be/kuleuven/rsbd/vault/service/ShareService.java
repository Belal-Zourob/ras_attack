package be.kuleuven.rsbd.vault.service;

import be.kuleuven.rsbd.vault.domain.model.Note;
import be.kuleuven.rsbd.vault.domain.model.NoteShare;
import be.kuleuven.rsbd.vault.domain.model.SharePermission;
import be.kuleuven.rsbd.vault.domain.model.UserAccount;
import be.kuleuven.rsbd.vault.domain.repository.NoteRepository;
import be.kuleuven.rsbd.vault.domain.repository.NoteShareRepository;
import be.kuleuven.rsbd.vault.domain.repository.UserAccountRepository;
import be.kuleuven.rsbd.vault.engine.acl.PermissionGraphEvaluator;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class ShareService {

    private final NoteShareRepository noteShareRepository;
    private final NoteRepository noteRepository;
    private final UserAccountRepository userAccountRepository;
    private final PermissionGraphEvaluator permissionEvaluator;
    private final VaultUserService vaultUserService;

    public ShareService(NoteShareRepository noteShareRepository,
                        NoteRepository noteRepository,
                        UserAccountRepository userAccountRepository,
                        PermissionGraphEvaluator permissionEvaluator,
                        VaultUserService vaultUserService) {
        this.noteShareRepository = noteShareRepository;
        this.noteRepository = noteRepository;
        this.userAccountRepository = userAccountRepository;
        this.permissionEvaluator = permissionEvaluator;
        this.vaultUserService = vaultUserService;
    }

    @Transactional
    public NoteShare shareNoteWithUser(Long ownerUserId,
                                       String noteUuid,
                                       String targetUsername,
                                       SharePermission permission) {
        Note note = noteRepository.findByNoteUuidWithOwner(noteUuid)
                .orElseThrow(() -> new SecurityException("Note not found"));

        if (!permissionEvaluator.isOwner(ownerUserId, note)) {
            throw new SecurityException("Only the note owner can grant share permissions");
        }

        if (targetUsername == null || targetUsername.isBlank()) {
            throw new IllegalArgumentException("Recipient username is required");
        }
        UserAccount recipient = userAccountRepository.findByUsernameIgnoreCase(targetUsername.trim())
                .orElseThrow(() -> new IllegalArgumentException("Recipient user does not exist"));

        if (recipient.getId().equals(ownerUserId)) {
            throw new IllegalArgumentException("Cannot share a note with yourself");
        }

        SharePermission effectivePerm = permission != null ? permission : SharePermission.READ;
        NoteShare share = noteShareRepository.findByNoteIdAndRecipientId(note.getId(), recipient.getId())
                .map(existing -> {
                    existing.setPermission(effectivePerm);
                    return existing;
                })
                .orElseGet(() -> new NoteShare(note, note.getOwner(), recipient, effectivePerm));

        NoteShare saved = noteShareRepository.save(share);
        vaultUserService.recordAudit(
                note.getOwner().getUsername(),
                "NOTE_SHARED",
                noteUuid,
                "Shared with " + recipient.getUsername() + " (" + effectivePerm + ")"
        );
        return saved;
    }

    @Transactional
    public void revokeShare(Long ownerUserId, String noteUuid, Long shareId) {
        Note note = noteRepository.findByNoteUuidWithOwner(noteUuid)
                .orElseThrow(() -> new SecurityException("Note not found"));

        if (!permissionEvaluator.isOwner(ownerUserId, note)) {
            throw new SecurityException("Only the note owner can revoke share permissions");
        }

        NoteShare share = noteShareRepository.findById(shareId)
                .orElseThrow(() -> new IllegalArgumentException("Share record not found"));

        if (!share.getNote().getId().equals(note.getId())) {
            throw new SecurityException("Share record does not belong to specified note");
        }

        noteShareRepository.delete(share);
        vaultUserService.recordAudit(note.getOwner().getUsername(), "SHARE_REVOKED", noteUuid, "Revoked share ID " + shareId);
    }

    @Transactional(readOnly = true)
    public List<NoteShare> listSharesForNote(Long requestingUserId, Note note) {
        if (!permissionEvaluator.isOwner(requestingUserId, note)) {
            return List.of();
        }
        return noteShareRepository.findAllByNoteId(note.getId());
    }

    @Transactional(readOnly = true)
    public List<NoteShare> listNotesSharedWithUser(Long recipientUserId) {
        return noteShareRepository.findAllByRecipientId(recipientUserId);
    }
}
