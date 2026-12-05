package be.kuleuven.rsbd.vault.engine.storage;

import org.springframework.stereotype.Component;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;

@Component
public class VaultBlobStorageEngine {

    private static final long MAX_BLOB_BYTES = 10 * 1024 * 1024L;

    private final AttachmentPathResolver pathResolver;

    public VaultBlobStorageEngine(AttachmentPathResolver pathResolver) {
        this.pathResolver = pathResolver;
    }

    public StoredBlobMetadata storeNewBlob(Long ownerUserId, byte[] content) throws IOException {
        if (content == null || content.length == 0) {
            throw new IllegalArgumentException("Attachment content cannot be empty");
        }
        if (content.length > MAX_BLOB_BYTES) {
            throw new IllegalArgumentException("Attachment exceeds maximum allowed size of 10 MB");
        }

        String storageKey = pathResolver.allocateIsolatedStorageKey(ownerUserId);
        Path targetPath = pathResolver.resolveForOwner(ownerUserId, storageKey);
        Files.createDirectories(targetPath.getParent());
        Files.write(targetPath, content, StandardOpenOption.CREATE_NEW, StandardOpenOption.WRITE);

        String checksum = computeSha256Hex(content);
        return new StoredBlobMetadata(storageKey, checksum, content.length);
    }

    public byte[] readBlob(Long blobOwnerUserId, String storageKey) throws IOException {
        if (storageKey != null && storageKey.startsWith("shared/")) {
            return readSharedBlob(storageKey);
        }
        Path path = pathResolver.resolveForOwner(blobOwnerUserId, storageKey);
        if (!Files.exists(path) || !Files.isRegularFile(path)) {
            throw new IOException("Attachment blob not found");
        }
        return Files.readAllBytes(path);
    }

    // --- Content-addressable (deduplicated) shared blobs -------------------

    public String sharedStorageKey(String sha256Hex) {
        return "shared/" + sha256Hex + ".blob";
    }

    public boolean sharedBlobExists(String storageKey) {
        return Files.exists(pathResolver.resolveShared(storageKey));
    }

    public void writeSharedBlobIfAbsent(String storageKey, byte[] content) throws IOException {
        Path path = pathResolver.resolveShared(storageKey);
        Files.createDirectories(path.getParent());
        if (!Files.exists(path)) {
            try {
                Files.write(path, content, StandardOpenOption.CREATE_NEW, StandardOpenOption.WRITE);
            } catch (java.nio.file.FileAlreadyExistsException ignored) {
                // another writer created the identical content concurrently
            }
        }
    }

    public byte[] readSharedBlob(String storageKey) throws IOException {
        Path path = pathResolver.resolveShared(storageKey);
        if (!Files.exists(path) || !Files.isRegularFile(path)) {
            throw new IOException("Attachment blob not found");
        }
        return Files.readAllBytes(path);
    }

    public void deleteSharedBlob(String storageKey) {
        try {
            Files.deleteIfExists(pathResolver.resolveShared(storageKey));
        } catch (Exception ignored) {
        }
    }

    public void deleteBlobIfPresent(Long blobOwnerUserId, String storageKey) {
        try {
            Path path = pathResolver.resolveForOwner(blobOwnerUserId, storageKey);
            Files.deleteIfExists(path);
        } catch (Exception ignored) {
        }
    }

    public String computeSha256Hex(byte[] data) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(md.digest(data));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }

    public record StoredBlobMetadata(String storageKey, String sha256Checksum, long byteSize) {
    }
}
