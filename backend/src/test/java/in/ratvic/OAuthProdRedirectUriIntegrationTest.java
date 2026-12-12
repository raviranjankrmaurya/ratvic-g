package in.ratvic;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

@TestPropertySource(properties = {
        "FRONTEND_URL=https://ratvic.in",
        "DASHBOARD_URL=https://app.ratvic.in",
        "COOKIE_SECURE=true",
        "COOKIE_SAME_SITE=Lax",
        "COOKIE_DOMAIN=.ratvic.in"
})
class OAuthProdRedirectUriIntegrationTest extends AbstractPostgresIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Test
    void googleAndLinkedInOAuthRedirectToRatvicInInProduction() throws Exception {
        MvcResult google = mockMvc.perform(get("/oauth2/authorization/google")
                        .header("Host", "ratvic-g.onrender.com")
                        .header("X-Forwarded-Host", "ratvic-g.onrender.com")
                        .header("X-Forwarded-Proto", "https"))
                .andExpect(status().isFound())
                .andReturn();

        String googleLocation = URLDecoder.decode(
                google.getResponse().getHeader(HttpHeaders.LOCATION),
                StandardCharsets.UTF_8);
        assertThat(googleLocation)
                .contains("redirect_uri=https://ratvic.in/login/oauth2/code/google")
                .doesNotContain("ratvic-g.onrender.com");

        MvcResult linkedin = mockMvc.perform(get("/oauth2/authorization/linkedin")
                        .header("Host", "ratvic-g.onrender.com")
                        .header("X-Forwarded-Host", "ratvic-g.onrender.com")
                        .header("X-Forwarded-Proto", "https"))
                .andExpect(status().isFound())
                .andReturn();

        String linkedinLocation = URLDecoder.decode(
                linkedin.getResponse().getHeader(HttpHeaders.LOCATION),
                StandardCharsets.UTF_8);
        assertThat(linkedinLocation)
                .contains("redirect_uri=https://ratvic.in/login/oauth2/code/linkedin")
                .doesNotContain("ratvic-g.onrender.com");
    }
}
