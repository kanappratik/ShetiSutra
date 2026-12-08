package com.shetisutra.advisory;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CommunityReplyRepository extends JpaRepository<CommunityReply, Long> {
  List<CommunityReply> findByPostIdOrderByCreatedAtAsc(Long postId);
  void deleteByPostId(Long postId);
}
