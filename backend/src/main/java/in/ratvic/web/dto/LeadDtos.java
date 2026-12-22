// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.web.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public final class LeadDtos {
    private LeadDtos() {}

    public record ContactEnquiryRequest(
            @NotBlank @Size(min = 2, max = 160) String fullName,
            @NotBlank @Email String workEmail,
            @NotBlank @Size(min = 2, max = 200) String companyName,
            @Pattern(regexp = "^$|^[+0-9()\\s-]{6,32}$", message = "Enter a valid contact phone number.")
            @Size(max = 40) String phone,
            @NotBlank @Size(max = 120) String topic,
            @NotBlank @Size(min = 10, max = 4000) String message,
            @Size(max = 160) String sourcePage,
            @Size(max = 160) String website,
            @Size(max = 4096) String captchaToken
    ) {}

    public record ConsultationBookingRequest(
            @NotBlank @Size(min = 2, max = 160) String fullName,
            @NotBlank @Email String workEmail,
            @NotBlank @Size(min = 2, max = 200) String companyName,
            @Size(max = 160) String roleTitle,
            @NotBlank @Size(max = 120) String industry,
            @NotNull LocalDate preferredDate,
            @NotBlank @Size(max = 40) String preferredTimeSlot,
            @NotBlank @Size(max = 80) String timezone,
            @NotBlank @Size(max = 160) String focusArea,
            @Size(max = 200) String erpStack,
            @Size(max = 2000) String notes,
            @Size(max = 160) String website,
            @Size(max = 4096) String captchaToken
    ) {}

    public record LeadSubmissionResponse(
            UUID id,
            String status,
            String message,
            Instant submittedAt
    ) {}
}
