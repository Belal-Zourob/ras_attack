package be.kuleuven.rsbd.vault.domain.repository;

import be.kuleuven.rsbd.vault.domain.model.NoteReferenceNode;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface NoteReferenceNodeRepository extends JpaRepository<NoteReferenceNode, Long> {

    @Query("SELECT r FROM NoteReferenceNode r JOIN FETCH r.sourceNote sn JOIN FETCH sn.owner JOIN FETCH r.targetNote tn JOIN FETCH tn.owner WHERE r.sourceNote.id = :sourceNoteId")
    List<NoteReferenceNode> findAllBySourceNoteId(@Param("sourceNoteId") Long sourceNoteId);

    @Query("SELECT r FROM NoteReferenceNode r JOIN FETCH r.sourceNote sn JOIN FETCH sn.owner JOIN FETCH r.targetNote tn JOIN FETCH tn.owner WHERE r.targetNote.id = :targetNoteId")
    List<NoteReferenceNode> findAllByTargetNoteId(@Param("targetNoteId") Long targetNoteId);

    void deleteAllBySourceNoteIdOrTargetNoteId(Long sourceNoteId, Long targetNoteId);
}
