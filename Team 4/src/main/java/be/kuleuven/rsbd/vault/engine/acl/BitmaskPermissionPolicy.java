package be.kuleuven.rsbd.vault.engine.acl;

public final class BitmaskPermissionPolicy {

    public static final int PERM_NONE = 0;
    public static final int PERM_READ = 1;
    public static final int PERM_WRITE = 1 | 2;
    public static final int PERM_OWNER = 1 | 2 | 4;

    private BitmaskPermissionPolicy() {
    }

    public static boolean satisfies(int grantedMask, int requiredMask) {
        return (grantedMask & requiredMask) == requiredMask;
    }
}
