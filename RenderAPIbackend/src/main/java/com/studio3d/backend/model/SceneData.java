package com.studio3d.backend.model;

import lombok.Data;
import java.util.List;

@Data
public class SceneData {
    private String modelUrl;
    private List<Material> materials;
    private List<Light> lights;
    private Environment environment;
    private double[] cameraPosition;

    @Data
    public static class Material {
        private String color;
        private double metalness;
        private double roughness;
        private String type;
    }

    @Data
    public static class Light {
        private String type;
        private String color;
        private double intensity;
        private double[] position;
    }

    @Data
    public static class Environment {
        private String type;   // "color" o "hdr"
        private String value;  // hex color si type=color
    }
}
