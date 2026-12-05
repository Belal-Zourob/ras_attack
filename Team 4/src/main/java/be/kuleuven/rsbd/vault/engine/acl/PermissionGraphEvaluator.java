package be.kuleuven.rsbd.vault.engine.acl;

import be.kuleuven.rsbd.vault.domain.model.Note;
import be.kuleuven.rsbd.vault.domain.model.NoteReferenceNode;
import be.kuleuven.rsbd.vault.domain.model.NoteShare;
import be.kuleuven.rsbd.vault.domain.repository.NoteShareRepository;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Optional;

@Component
public class PermissionGraphEvaluator {

    private final NoteShareRepository noteShareRepository;
    private final ShareTransitivityResolver transitivityResolver;

    public PermissionGraphEvaluator(NoteShareRepository noteShareRepository,
                                    ShareTransitivityResolver transitivityResolver) {
        this.noteShareRepository = noteShareRepository;
        this.transitivityResolver = transitivityResolver;
    }

    public int evaluateEffectiveMask(Long requestingUserId, Note note) {
        if (requestingUserId == null || note == null) {
            return BitmaskPermissionPolicy.PERM_NONE;
        }
        if (note.getOwner().getId().equals(requestingUserId)) {
            return BitmaskPermissionPolicy.PERM_OWNER;
        }
        Optional<NoteShare> directShare = noteShareRepository.findByNoteIdAndRecipientId(note.getId(), requestingUserId);
        return directShare.map(ns -> ns.getPermission().getBitmask())
                .orElse(BitmaskPermissionPolicy.PERM_NONE);
    }

    public boolean canRead(Long requestingUserId, Note note) {
        return BitmaskPermissionPolicy.satisfies(
                evaluateEffectiveMask(requestingUserId, note),
                BitmaskPermissionPolicy.PERM_READ
        );
    }

    public boolean canWrite(Long requestingUserId, Note note) {
        return BitmaskPermissionPolicy.satisfies(
                evaluateEffectiveMask(requestingUserId, note),
                BitmaskPermissionPolicy.PERM_WRITE
        );
    }

    public boolean isOwner(Long requestingUserId, Note note) {
        return BitmaskPermissionPolicy.satisfies(
                evaluateEffectiveMask(requestingUserId, note),
                BitmaskPermissionPolicy.PERM_OWNER
        );
    }

    public boolean canReadReferencedTarget(Long requestingUserId, Note sourceNote, NoteReferenceNode referenceNode) {
        if (!canRead(requestingUserId, sourceNote)) {
            return false;
        }
        List<PermissionGraphEdge> edges = noteShareRepository.findAllEdgesInvolvingUser(requestingUserId)
                .stream()
                .map(ns -> new PermissionGraphEdge(
                        ns.getNote().getId(),
                        ns.getOwner().getId(),
                        ns.getRecipient().getId(),
                        ns.getPermission().getBitmask()
                ))
                .toList();
        int mask = transitivityResolver.resolveReferencedNoteMask(requestingUserId, sourceNote, referenceNode, edges);
        return BitmaskPermissionPolicy.satisfies(mask, BitmaskPermissionPolicy.PERM_READ);
    }
}
