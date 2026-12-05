package be.kuleuven.rsbd.vault.engine.storage;

import be.kuleuven.rsbd.vault.domain.model.Attachment;
import be.kuleuven.rsbd.vault.domain.repository.AttachmentRepository;
import org.springframework.stereotype.Component;

import java.util.Optional;

@Component
public class BlobDeduplicationIndex {

    private final AttachmentRepository attachmentRepository;
    private final ArchiveManifestValidator manifestValidator;

    public BlobDeduplicationIndex(AttachmentRepository attachmentRepository,
                                  ArchiveManifestValidator manifestValidator) {
        this.attachmentRepository = attachmentRepository;
        this.manifestValidator = manifestValidator;
    }

    public Optional<String> resolveExistingOwnerStorageKey(Long ownerUserId,
                                                           String sha256Checksum,
                                                           String manifestStorageRefKey) {
        manifestValidator.validateStorageReferenceKey(manifestStorageRefKey);
        if (ownerUserId == null || sha256Checksum == null || !sha256Checksum.matches("[0-9a-fA-F]{64}")) {
            return Optional.empty();
        }
        return attachmentRepository.findFirstBySha256ChecksumAndOwnerId(sha256Checksum.toLowerCase(), ownerUserId)
                .map(Attachment::getStorageKey);
    }
}
