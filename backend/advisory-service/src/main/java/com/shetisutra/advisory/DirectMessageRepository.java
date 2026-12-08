package com.shetisutra.advisory;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface DirectMessageRepository extends JpaRepository<DirectMessage, Long> {
  @Query("SELECT m FROM DirectMessage m WHERE (m.senderId = :u1 AND m.recipientId = :u2) OR (m.senderId = :u2 AND m.recipientId = :u1) ORDER BY m.createdAt ASC, m.id ASC")
  List<DirectMessage> findThread(@Param("u1") Long u1, @Param("u2") Long u2);

  @Query("SELECT m FROM DirectMessage m WHERE m.senderId = :uid OR m.recipientId = :uid ORDER BY m.createdAt DESC, m.id DESC")
  List<DirectMessage> findRecentForUser(@Param("uid") Long uid);
}
