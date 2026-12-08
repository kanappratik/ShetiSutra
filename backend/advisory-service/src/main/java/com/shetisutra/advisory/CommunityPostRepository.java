package com.shetisutra.advisory;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CommunityPostRepository extends JpaRepository<CommunityPost, Long> {
  List<CommunityPost> findTop50ByOrderByCreatedAtDesc();
  List<CommunityPost> findTop50ByChannelOrderByCreatedAtDesc(String channel);
  List<CommunityPost> findByChannel(String channel);
  long countByChannel(String channel);
}
