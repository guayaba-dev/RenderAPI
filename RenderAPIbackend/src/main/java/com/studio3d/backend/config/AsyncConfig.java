package com.studio3d.backend.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;
import java.util.concurrent.Executor;

@Configuration
public class AsyncConfig {

    @Bean(name = "renderExecutor")
    public Executor renderExecutor() {
        ThreadPoolTaskExecutor executor = new ThreadPoolTaskExecutor();
        executor.setCorePoolSize(1);    // un solo thread para OpenGL
        executor.setMaxPoolSize(1);     // nunca más de uno
        executor.setQueueCapacity(10);
        executor.setThreadNamePrefix("render-");
        executor.initialize();
        return executor;
    }
}

