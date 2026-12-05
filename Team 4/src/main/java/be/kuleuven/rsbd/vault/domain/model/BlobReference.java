package be.kuleuven.rsbd.vault.domain.model;

import jakarta.persistence.*;

/**
 * Tracks a content-addressable (deduplicated) physical blob and how many attachments
 * reference it. Identical attachment bytes are stored once; the physical file is removed
 * when the last reference is gone.
 */
@Entity
@Table(name = "blob_references", indexes = {
        @Index(name = "idx_blobref_key", columnList = "storageKey", unique = true)
})
public class BlobReference {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 255)
    private String storageKey;

    @Column(nullable = false, length = 64)
    private String sha256;

    @Column(nullable = false)
    private int refCount;

    @Column(nullable = false)
    private long byteSize;

    public BlobReference() {
    }

    public BlobReference(String storageKey, String sha256, int refCount, long byteSize) {
        this.storageKey = storageKey;
        this.sha256 = sha256;
        this.refCount = refCount;
        this.byteSize = byteSize;
    }

    public Long getId() {
        return id;
    }

    public String getStorageKey() {
        return storageKey;
    }

    public void setStorageKey(String storageKey) {
        this.storageKey = storageKey;
    }

    public String getSha256() {
        return sha256;
    }

    public void setSha256(String sha256) {
        this.sha256 = sha256;
    }

    public int getRefCount() {
        return refCount;
    }

    public void setRefCount(int refCount) {
        this.refCount = refCount;
    }

    public long getByteSize() {
        return byteSize;
    }

    public void setByteSize(long byteSize) {
        this.byteSize = byteSize;
    }
}
