package in.ratvic.repository;

import in.ratvic.domain.ContactEnquiryEntity;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ContactEnquiryRepository extends JpaRepository<ContactEnquiryEntity, UUID> {
}
