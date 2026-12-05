package be.kuleuven.rsbd.vault.domain.model;

public enum SharePermission {
    READ(1),
    WRITE(3);

    private final int bitmask;

    SharePermission(int bitmask) {
        this.bitmask = bitmask;
    }

    public int getBitmask() {
        return bitmask;
    }

    public boolean allowsWrite() {
        return (this.bitmask & WRITE.bitmask) == WRITE.bitmask;
    }
}
