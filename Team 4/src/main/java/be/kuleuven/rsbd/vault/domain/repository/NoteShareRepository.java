package be.kuleuven.rsbd.vault.domain.repository;

import be.kuleuven.rsbd.vault.domain.model.NoteShare;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface NoteShareRepository extends JpaRepository<NoteShare, Long> {

    @Query("SELECT ns FROM NoteShare ns JOIN FETCH ns.note n JOIN FETCH n.owner JOIN FETCH ns.recipient WHERE ns.recipient.id = :recipientId ORDER BY ns.createdAt DESC")
    List<NoteShare> findAllByRecipientId(@Param("recipientId") Long recipientId);

    @Query("SELECT ns FROM NoteShare ns JOIN FETCH ns.note n JOIN FETCH ns.owner JOIN FETCH ns.recipient WHERE ns.note.id = :noteId ORDER BY ns.createdAt DESC")
    List<NoteShare> findAllByNoteId(@Param("noteId") Long noteId);

    @Query("SELECT ns FROM NoteShare ns JOIN FETCH ns.note n JOIN FETCH ns.owner JOIN FETCH ns.recipient WHERE ns.note.id = :noteId AND ns.recipient.id = :recipientId")
    Optional<NoteShare> findByNoteIdAndRecipientId(@Param("noteId") Long noteId, @Param("recipientId") Long recipientId);

    @Query("SELECT ns FROM NoteShare ns JOIN FETCH ns.note n JOIN FETCH ns.owner JOIN FETCH ns.recipient WHERE ns.owner.id = :userId OR ns.recipient.id = :userId")
    List<NoteShare> findAllEdgesInvolvingUser(@Param("userId") Long userId);

    void deleteAllByNoteId(Long noteId);
}
