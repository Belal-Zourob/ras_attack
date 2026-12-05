package be.kuleuven.rsbd.vault.engine.storage;

import org.springframework.stereotype.Component;

import java.text.Normalizer;
import java.util.Set;

@Component
public class ArchiveManifestValidator {

    private static final Set<String> ALLOWED_CONTENT_TYPES = Set.of(
            "image/png",
            "image/jpeg",
            "image/gif",
            "image/webp",
            "application/pdf",
            "text/plain",
            "text/markdown",
            "application/octet-stream"
    );

    public String sanitizeDisplayFilename(String rawFilename) {
        if (rawFilename == null || rawFilename.isBlank()) {
            return "attachment.bin";
        }
        String normalized = Normalizer.normalize(rawFilename, Normalizer.Form.NFKC);
        int lastSlash = Math.max(normalized.lastIndexOf('/'), normalized.lastIndexOf('\\'));
        if (lastSlash >= 0) {
            normalized = normalized.substring(lastSlash + 1);
        }
        String cleaned = normalized.replaceAll("[^a-zA-Z0-9._\\- ]", "_").trim();
        if (cleaned.isEmpty() || cleaned.equals(".") || cleaned.equals("..")) {
            return "attachment.bin";
        }
        if (cleaned.length() > 120) {
            cleaned = cleaned.substring(cleaned.length() - 120);
        }
        return cleaned;
    }

    public String validateContentType(String rawContentType) {
        if (rawContentType == null || rawContentType.isBlank()) {
            return "application/octet-stream";
        }
        String lower = rawContentType.trim().toLowerCase();
        int semicolon = lower.indexOf(';');
        if (semicolon > 0) {
            lower = lower.substring(0, semicolon).trim();
        }
        return ALLOWED_CONTENT_TYPES.contains(lower) ? lower : "application/octet-stream";
    }

    public void validateStorageReferenceKey(String storageRefKey) {
        if (storageRefKey == null || storageRefKey.isBlank()) {
            return;
        }
        String normalized = Normalizer.normalize(storageRefKey, Normalizer.Form.NFKC);
        if (normalized.contains("..") || normalized.startsWith("/") || normalized.startsWith("\\") || normalized.contains(":")) {
            throw new SecurityException("Invalid storage reference key in manifest");
        }
    }
}
