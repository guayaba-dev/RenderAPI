package com.studio3d.backend.model;

import lombok.Data;
import java.util.Date;
import java.util.UUID;

@Data
public class RenderJob {
    private String id;
    private SceneData sceneData;
    private JobStatus status;
    private Date createdAt;
    private String resultUrl;
    private byte[] resultBytes;

    public RenderJob(SceneData sceneData) {
        this.id = UUID.randomUUID().toString();
        this.sceneData = sceneData;
        this.status = JobStatus.PENDING;
        this.createdAt = new Date();
    }

    public void setResult(byte[] bytes) {
        this.resultBytes = bytes;
        this.resultUrl = id + ".png";
        this.status = JobStatus.COMPLETED;
    }
}

