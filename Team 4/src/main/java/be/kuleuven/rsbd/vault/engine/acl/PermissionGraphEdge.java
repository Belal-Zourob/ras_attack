package be.kuleuven.rsbd.vault.engine.acl;

public record PermissionGraphEdge(
        Long noteId,
        Long grantorUserId,
        Long granteeUserId,
        int permissionMask
) {
    public boolean grantsDirectedAccess(Long targetNoteId, Long expectedOwnerId, Long candidateRecipientId) {
        return this.noteId.equals(targetNoteId)
                && this.grantorUserId.equals(expectedOwnerId)
                && this.granteeUserId.equals(candidateRecipientId);
    }
}
