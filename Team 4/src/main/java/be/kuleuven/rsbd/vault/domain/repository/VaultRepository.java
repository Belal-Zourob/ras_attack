package be.kuleuven.rsbd.vault.domain.repository;

import be.kuleuven.rsbd.vault.domain.model.Vault;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface VaultRepository extends JpaRepository<Vault, Long> {

    @Query("SELECT v FROM Vault v JOIN FETCH v.owner WHERE v.owner.id = :ownerId")
    Optional<Vault> findByOwnerId(@Param("ownerId") Long ownerId);

    @Query("SELECT v FROM Vault v JOIN FETCH v.owner WHERE v.vaultUuid = :vaultUuid AND v.owner.id = :ownerId")
    Optional<Vault> findByVaultUuidAndOwnerId(@Param("vaultUuid") String vaultUuid, @Param("ownerId") Long ownerId);
}
