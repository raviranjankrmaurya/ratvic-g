package in.ratvic.repository;

import in.ratvic.domain.WebsiteSettingEntity;
import org.springframework.data.jpa.repository.JpaRepository;

public interface WebsiteSettingRepository extends JpaRepository<WebsiteSettingEntity, String> {
}
