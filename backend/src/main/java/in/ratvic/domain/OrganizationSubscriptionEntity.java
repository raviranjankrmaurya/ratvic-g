package in.ratvic.domain;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "organization_subscriptions")
public class OrganizationSubscriptionEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "organization_name", nullable = false, length = 200)
    private String organizationName;

    @Column(name = "plan_tier", nullable = false, length = 60)
    private String planTier = "ENTERPRISE_VPC";

    @Column(name = "monthly_usd", nullable = false, precision = 12, scale = 2)
    private BigDecimal monthlyUsd = new BigDecimal("2500.00");

    @Column(name = "seat_limit", nullable = false)
    private int seatLimit = 25;

    @Column(name = "billing_status", nullable = false, length = 40)
    private String billingStatus = "ACTIVE";

    @Column(name = "next_renewal_date")
    private LocalDate nextRenewalDate;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    public UUID getId() { return id; }
    public String getOrganizationName() { return organizationName; }
    public void setOrganizationName(String organizationName) { this.organizationName = organizationName; }
    public String getPlanTier() { return planTier; }
    public void setPlanTier(String planTier) { this.planTier = planTier; }
    public BigDecimal getMonthlyUsd() { return monthlyUsd; }
    public void setMonthlyUsd(BigDecimal monthlyUsd) { this.monthlyUsd = monthlyUsd; }
    public int getSeatLimit() { return seatLimit; }
    public void setSeatLimit(int seatLimit) { this.seatLimit = seatLimit; }
    public String getBillingStatus() { return billingStatus; }
    public void setBillingStatus(String billingStatus) { this.billingStatus = billingStatus; }
    public LocalDate getNextRenewalDate() { return nextRenewalDate; }
    public void setNextRenewalDate(LocalDate nextRenewalDate) { this.nextRenewalDate = nextRenewalDate; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
