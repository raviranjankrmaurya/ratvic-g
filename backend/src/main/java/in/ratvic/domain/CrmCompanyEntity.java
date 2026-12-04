package in.ratvic.domain;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "crm_companies")
public class CrmCompanyEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false, length = 200)
    private String name;

    @Column(length = 160)
    private String domain;

    @Column(length = 120)
    private String industry;

    @Column(length = 80)
    private String country;

    @Column(name = "employee_band", length = 60)
    private String employeeBand;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    public UUID getId() { return id; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getDomain() { return domain; }
    public void setDomain(String domain) { this.domain = domain; }
    public String getIndustry() { return industry; }
    public void setIndustry(String industry) { this.industry = industry; }
    public String getCountry() { return country; }
    public void setCountry(String country) { this.country = country; }
    public String getEmployeeBand() { return employeeBand; }
    public void setEmployeeBand(String employeeBand) { this.employeeBand = employeeBand; }
    public Instant getCreatedAt() { return createdAt; }
}
