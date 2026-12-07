package com.careflow.hms.identity;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;

class BootstrapConfigurationTest {
 private final ApplicationContextRunner runner=new ApplicationContextRunner()
  .withUserConfiguration(BootstrapConfiguration.class).withBean(BootstrapService.class,()->mock(BootstrapService.class));
 @Test void bootstrapIsDisabledByDefault(){runner.run(ctx->assertThat(ctx).doesNotHaveBean("bootstrapRunner"));}
 @Test void bootstrapRequiresExplicitTrue(){runner.withPropertyValues("HMS_BOOTSTRAP_ENABLED=false").run(ctx->assertThat(ctx).doesNotHaveBean("bootstrapRunner"));}
 @Test void explicitEnableRegistersRunner(){runner.withPropertyValues("HMS_BOOTSTRAP_ENABLED=true").run(ctx->assertThat(ctx).hasBean("bootstrapRunner"));}
}
