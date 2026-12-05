package be.kuleuven.rsbd.vault.domain.repository;

import be.kuleuven.rsbd.vault.domain.model.BlobReference;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface BlobReferenceRepository extends JpaRepository<BlobReference, Long> {

    Optional<BlobReference> findByStorageKey(String storageKey);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT b FROM BlobReference b WHERE b.storageKey = :storageKey")
    Optional<BlobReference> findByStorageKeyForUpdate(@Param("storageKey") String storageKey);
}
