// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.domain;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "system_configurations")
public class SystemConfigurationEntity {
    @Id
    @Column(name = "config_key", nullable = false, length = 120)
    private String configKey;

    @Column(name = "config_value", nullable = false, length = 500)
    private String configValue;

    @Column(nullable = false, length = 60)
    private String category;

    @Column(nullable = false, length = 320)
    private String description;

    @Column(name = "updated_by_email", length = 255)
    private String updatedByEmail;

    @Column(name = "data_type", nullable = false, length = 32)
    private String dataType = "STRING";

    @Column(name = "default_value", length = 500)
    private String defaultValue;

    @Column(name = "allowed_range", length = 120)
    private String allowedRange;

    @Column(nullable = false, length = 32)
    private String environment = "ALL";

    @Column(name = "is_sensitive", nullable = false)
    private boolean sensitive = false;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    public String getConfigKey() { return configKey; }
    public void setConfigKey(String configKey) { this.configKey = configKey; }
    public String getConfigValue() { return configValue; }
    public void setConfigValue(String configValue) { this.configValue = configValue; }
    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public String getUpdatedByEmail() { return updatedByEmail; }
    public void setUpdatedByEmail(String updatedByEmail) { this.updatedByEmail = updatedByEmail; }
    public String getDataType() { return dataType; }
    public void setDataType(String dataType) { this.dataType = dataType; }
    public String getDefaultValue() { return defaultValue; }
    public void setDefaultValue(String defaultValue) { this.defaultValue = defaultValue; }
    public String getAllowedRange() { return allowedRange; }
    public void setAllowedRange(String allowedRange) { this.allowedRange = allowedRange; }
    public String getEnvironment() { return environment; }
    public void setEnvironment(String environment) { this.environment = environment; }
    public boolean isSensitive() { return sensitive; }
    public void setSensitive(boolean sensitive) { this.sensitive = sensitive; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
