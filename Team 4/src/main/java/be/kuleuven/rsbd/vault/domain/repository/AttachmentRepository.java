package be.kuleuven.rsbd.vault.domain.repository;

import be.kuleuven.rsbd.vault.domain.model.Attachment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface AttachmentRepository extends JpaRepository<Attachment, Long> {

    @Query("SELECT a FROM Attachment a JOIN FETCH a.note n JOIN FETCH n.owner JOIN FETCH a.owner WHERE a.note.id = :noteId ORDER BY a.createdAt DESC")
    List<Attachment> findAllByNoteId(@Param("noteId") Long noteId);

    @Query("SELECT a FROM Attachment a JOIN FETCH a.note n JOIN FETCH n.owner JOIN FETCH a.owner WHERE a.attachmentUuid = :attachmentUuid")
    Optional<Attachment> findByAttachmentUuidWithNoteAndOwner(@Param("attachmentUuid") String attachmentUuid);

    @Query("SELECT a FROM Attachment a JOIN FETCH a.note n JOIN FETCH n.owner JOIN FETCH a.owner WHERE a.owner.id = :ownerId")
    List<Attachment> findAllByOwnerId(@Param("ownerId") Long ownerId);

    @Query("SELECT a FROM Attachment a JOIN FETCH a.owner WHERE a.sha256Checksum = :checksum AND a.owner.id = :ownerId")
    Optional<Attachment> findFirstBySha256ChecksumAndOwnerId(@Param("checksum") String checksum, @Param("ownerId") Long ownerId);
}
