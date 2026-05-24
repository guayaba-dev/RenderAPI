package com.studio3d.backend.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.studio3d.backend.engine.RenderEngine;
import com.studio3d.backend.model.JobStatus;
import com.studio3d.backend.model.RenderJob;
import com.studio3d.backend.model.RenderRequest;
import com.studio3d.backend.model.SceneData;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Slf4j
@Service
@RequiredArgsConstructor
public class JobService {

    private final RenderEngine renderEngine;
    private final ObjectMapper objectMapper;
    private final Map<String, RenderJob> jobQueue = new ConcurrentHashMap<>();

    public RenderJob createJob(SceneData sceneData) {
        RenderJob job = new RenderJob(sceneData);
        jobQueue.put(job.getId(), job);
        log.info("Job creado: {}", job.getId());
        processJob(job);
        return job;
    }

    @Async("renderExecutor")
    public void processJob(RenderJob job) {
        job.setStatus(JobStatus.PROCESSING);
        log.info("Procesando job: {}", job.getId());
        try {
            //String sceneJson = objectMapper.writeValueAsString(job.getSceneData().getSceneJSON());
            String sceneJson = job.getSceneData().getSceneJSON();
            RenderRequest.RenderSettings settings = new RenderRequest.RenderSettings();
            byte[] imageBytes = renderEngine.render(settings, sceneJson);
            // Por ahora guardamos los bytes en memoria como base64
            job.setResult(imageBytes);
            log.info("Job completado: {}", job.getId());
        } catch (Exception e) {
            log.error("Error procesando job {}: {}", job.getId(), e.getMessage());
            job.setStatus(JobStatus.FAILED);
        }
    }

    public RenderJob getJob(String jobId) {
        RenderJob job = jobQueue.get(jobId);
        if (job == null) throw new RuntimeException("Job no encontrado: " + jobId);
        return job;
    }
}





