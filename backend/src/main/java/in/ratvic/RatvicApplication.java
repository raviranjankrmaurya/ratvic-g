package in.ratvic;

import in.ratvic.config.RatvicProperties;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.EnableConfigurationProperties;

@SpringBootApplication
@EnableConfigurationProperties(RatvicProperties.class)
public class RatvicApplication {

    public static void main(String[] args) {
        SpringApplication.run(RatvicApplication.class, args);
    }
}
