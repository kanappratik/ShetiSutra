package com.shetisutra.advisory;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CommunityChannelRepository extends JpaRepository<CommunityChannel, Long> {
  List<CommunityChannel> findAllByOrderByPinnedDescIdAsc();
  List<CommunityChannel> findByArchivedFalseOrderByPinnedDescIdAsc();
  Optional<CommunityChannel> findBySlug(String slug);
  boolean existsBySlug(String slug);
}
