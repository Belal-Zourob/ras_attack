package be.kuleuven.rsbd.vault.engine.acl;

import be.kuleuven.rsbd.vault.domain.model.Note;
import be.kuleuven.rsbd.vault.domain.model.NoteReferenceNode;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
public class ShareTransitivityResolver {

    public int resolveReferencedNoteMask(Long requestingUserId,
                                         Note sourceNote,
                                         NoteReferenceNode referenceNode,
                                         List<PermissionGraphEdge> activeShareEdges) {
        Note targetNote = referenceNode.getTargetNote();
        Long targetOwnerId = targetNote.getOwner().getId();
        if (targetOwnerId.equals(requestingUserId)) {
            return BitmaskPermissionPolicy.PERM_OWNER;
        }

        boolean citationContext = "CITATION".equals(referenceNode.getReferenceContext());
        boolean requesterAuthoredSource = sourceNote.getOwner().getId().equals(requestingUserId);

        int resolvedMask = BitmaskPermissionPolicy.PERM_NONE;
        for (PermissionGraphEdge edge : activeShareEdges) {
            if (edge.grantsDirectedAccess(targetNote.getId(), targetOwnerId, requestingUserId)) {
                resolvedMask |= edge.permissionMask();
            }
            if (citationContext && requesterAuthoredSource
                    && edge.grantsDirectedAccess(sourceNote.getId(), requestingUserId, targetOwnerId)) {
                resolvedMask |= edge.permissionMask();
            }
        }
        return resolvedMask;
    }
}
