package com.studio3d.backend.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.studio3d.backend.model.RenderJob;
import com.studio3d.backend.model.SceneData;
import com.studio3d.backend.service.JobService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.ObjectStreamClass;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.Base64;
import java.util.Map;
import java.util.UUID;

@Slf4j
@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
@CrossOrigin(origins = "http://localhost:5173") // puerto de Vite
public class RenderController {

    private final JobService jobService;

    @PostMapping("/render")
    public ResponseEntity<Map<String, String>> submitRender(
            @RequestParam("model") MultipartFile modelFile,
            @RequestParam("config") String configJson
    ) {
        log.info("Render recibido: {}", modelFile.getOriginalFilename());
        log.info("Scene recibido: {}", configJson);

        try {

        String tmpPath = "/tmp/render_" + UUID.randomUUID() + "_" + modelFile.getOriginalFilename();
        Path path = Paths.get(tmpPath);
        Files.write(path, modelFile.getBytes());

        ObjectMapper mapper = new ObjectMapper();
        Map sceneMap = mapper.readValue(configJson, Map.class);
        sceneMap.put("modelPath", tmpPath);

            // Ruta absoluta a los assets del motor
        String assetsPath = Paths.get(System.getProperty("user.dir"))
                .getParent()
                .resolve("offScreenRender/assets")
                .toAbsolutePath()
                .toString();


        log.error(System.getProperty("user.dir"));
        log.error(assetsPath);

        sceneMap.put("modelPath", tmpPath);
        sceneMap.put("assetsPath", assetsPath); // ← agrega esto

        String enrichedJson = mapper.writeValueAsString(sceneMap);

        SceneData sceneData = new SceneData();
        sceneData.setModelUrl(modelFile.getOriginalFilename());
        sceneData.setSceneJSON(enrichedJson);
        RenderJob job = jobService.createJob(sceneData);
        return ResponseEntity.ok(Map.of("jobId", job.getId()));

        } catch (Exception e) {
            log.error("Error guardando modelo: {}", e.getMessage());
            return ResponseEntity.internalServerError().body(Map.of("error", e.getMessage()));
        }


    }

    @GetMapping("/status/{jobId}")
    public ResponseEntity<Map<String, String>> getJobStatus(@PathVariable String jobId) {
        RenderJob job = jobService.getJob(jobId);
        return ResponseEntity.ok(Map.of(
                "jobId", job.getId(),
                "status", job.getStatus().name()
        ));
    }

    @GetMapping("/result/{jobId}")
    public ResponseEntity<byte[]> downloadResult(@PathVariable String jobId) {
        RenderJob job = jobService.getJob(jobId);

        log.info("result Bytes length: {}", job.getResultBytes() != null ? job.getResultBytes().length : "NULL");

        if (job.getResultBytes() == null) {
            return ResponseEntity.accepted().build();
        }
        return ResponseEntity.ok()
                .header("Content-Type", "image/png")
                .header("Content-Disposition", "attachment; filename=\"render.png\"")
                .body(job.getResultBytes());
    }

}