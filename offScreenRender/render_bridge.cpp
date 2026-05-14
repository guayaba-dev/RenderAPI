#include "core/pch.hpp"
#include <cstdio>
#include <iostream>
#define STB_IMAGE_WRITE_IMPLEMENTATION
#include <stb_image_write.h>

#include <core/engine.h>
#include <core/renderer.h>
#include <jni.h>
#include <json.hpp>
#include <vector>

using json = nlohmann::json;

// Buffer global para acumular los bytes del PNG
static std::vector<unsigned char> g_pngBuffer;

// Callback que stb_image_write llama para escribir los bytes
static void pngWriteCallback(void *context, void *data, int size) {
  unsigned char *bytes = (unsigned char *)data;
  g_pngBuffer.insert(g_pngBuffer.end(), bytes, bytes + size);
}

// Convierte hex "#rrggbb" a glm::vec3 0..1
static glm::vec3 hexToVec3(const std::string &hex) {
  int r = std::stoi(hex.substr(1, 2), nullptr, 16);
  int g = std::stoi(hex.substr(3, 2), nullptr, 16);
  int b = std::stoi(hex.substr(5, 2), nullptr, 16);
  return glm::vec3(r / 255.f, g / 255.f, b / 255.f);
}

static void loadSceneFromJson(json &scene, entt::registry &world) {

  if (scene["background"]["type"] == "color") {
    glm::vec3 bgColor = hexToVec3(scene["background"]["value"]);
    // El color de fondo se setea en BeginDraw via glClearColor
    glClearColor(bgColor.r, bgColor.g, bgColor.b, 1.0f);
  }
}

extern "C" {

JNIEXPORT jbyteArray JNICALL
Java_com_studio3d_backend_engine_CppEngineAdapter_renderSceneNative(
    JNIEnv *env, jobject obj, jstring sceneJson, jint width, jint height) {
  g_pngBuffer.clear();

  const char *jsonStr = env->GetStringUTFChars(sceneJson, nullptr);

  json scene = json::parse(jsonStr);

  std::shared_ptr<Window> windowPtr(Window::createOffscreen(width, height));
  Engine engine;
  engine.startOffscreen(windowPtr);

  loadSceneFromJson(scene, engine.getWorld());

  Renderer::initFBO(width, height);

  Renderer::genMatrix(engine.getWorld());
  Renderer::BeginDraw();
  Renderer::drawMeshes(engine.getWorld());
  Renderer::EndDraw();

  std::vector<unsigned char> pixels = Renderer::capturePixels(width, height);
  stbi_write_png_to_func(pngWriteCallback, nullptr, width, height, 3,
                         pixels.data(), width * 3);

  env->ReleaseStringUTFChars(sceneJson, jsonStr);

  // Convertir a jbyteArray para Java
  jbyteArray result = env->NewByteArray((jsize)g_pngBuffer.size());
  env->SetByteArrayRegion(result, 0, (jsize)g_pngBuffer.size(),
                          (const jbyte *)g_pngBuffer.data());

  return result;
}

} // extern "C"
