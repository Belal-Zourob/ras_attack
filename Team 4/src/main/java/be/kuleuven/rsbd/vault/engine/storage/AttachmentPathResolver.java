package be.kuleuven.rsbd.vault.engine.storage;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.UUID;

@Component
public class AttachmentPathResolver {

    private final Path storageRoot;

    public AttachmentPathResolver(@Value("${vault.storage.root-dir:./data/storage}") String rootDir) throws IOException {
        this.storageRoot = Paths.get(rootDir).toAbsolutePath().normalize();
        Files.createDirectories(this.storageRoot);
    }

    public String allocateIsolatedStorageKey(Long ownerUserId) {
        if (ownerUserId == null || ownerUserId <= 0) {
            throw new IllegalArgumentException("Valid ownerUserId required for storage allocation");
        }
        return "user_" + ownerUserId + "/" + UUID.randomUUID() + ".blob";
    }

    public Path resolveForOwner(Long expectedOwnerId, String storageKey) {
        if (expectedOwnerId == null || storageKey == null || storageKey.isBlank()) {
            throw new SecurityException("Missing owner or storage key");
        }
        String expectedPrefix = "user_" + expectedOwnerId + "/";
        if (!storageKey.startsWith(expectedPrefix)) {
            throw new SecurityException("Cross-vault storage key access denied");
        }
        Path userDir = storageRoot.resolve("user_" + expectedOwnerId).normalize();
        Path resolved = storageRoot.resolve(storageKey).normalize();
        if (!resolved.startsWith(userDir) || !resolved.startsWith(storageRoot)) {
            throw new SecurityException("Path traversal attempt blocked");
        }
        return resolved;
    }

    public Path resolveShared(String storageKey) {
        if (storageKey == null || !storageKey.startsWith("shared/")) {
            throw new SecurityException("Invalid shared storage key");
        }
        Path sharedDir = storageRoot.resolve("shared").normalize();
        Path resolved = storageRoot.resolve(storageKey).normalize();
        if (!resolved.startsWith(sharedDir) || !resolved.startsWith(storageRoot)) {
            throw new SecurityException("Path traversal attempt blocked");
        }
        return resolved;
    }

    public Path getStorageRoot() {
        return storageRoot;
    }
}
