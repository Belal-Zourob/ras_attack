package be.kuleuven.rsbd.vault.domain.repository;

import be.kuleuven.rsbd.vault.domain.model.Note;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface NoteRepository extends JpaRepository<Note, Long> {

    @Query("SELECT n FROM Note n JOIN FETCH n.owner JOIN FETCH n.vault WHERE n.owner.id = :ownerId ORDER BY n.pinned DESC, n.updatedAt DESC")
    List<Note> findAllByOwnerIdOrderByPinnedDescUpdatedAtDesc(@Param("ownerId") Long ownerId);

    @Query("SELECT n FROM Note n JOIN FETCH n.owner JOIN FETCH n.vault WHERE n.noteUuid = :noteUuid")
    Optional<Note> findByNoteUuidWithOwner(@Param("noteUuid") String noteUuid);

    @Query("SELECT n FROM Note n JOIN FETCH n.owner JOIN FETCH n.vault WHERE n.noteUuid = :noteUuid AND n.owner.id = :ownerId")
    Optional<Note> findByNoteUuidAndOwnerId(@Param("noteUuid") String noteUuid, @Param("ownerId") Long ownerId);

    @Query("SELECT n FROM Note n JOIN FETCH n.owner JOIN FETCH n.vault WHERE n.id = :id")
    Optional<Note> findByIdWithOwner(@Param("id") Long id);
}
