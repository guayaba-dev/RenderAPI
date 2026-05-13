#define STB_IMAGE_WRITE_IMPLEMENTATION
#include "stb_image_write.h"
#include <core/engine.h>
#include <core/renderer.h>
#include <jni.h>
#include <vector>

// Buffer global para acumular los bytes del PNG
static std::vector<unsigned char> g_pngBuffer;

// Callback que stb_image_write llama para escribir los bytes
static void pngWriteCallback(void *context, void *data, int size) {
  unsigned char *bytes = (unsigned char *)data;
  g_pngBuffer.insert(g_pngBuffer.end(), bytes, bytes + size);
}

extern "C" {

JNIEXPORT jbyteArray JNICALL
Java_com_studio3d_backend_engine_CppEngineAdapter_renderSceneNative(
    JNIEnv *env, jobject obj, jstring sceneJson, jint width, jint height) {
  g_pngBuffer.clear();

  const char *json = env->GetStringUTFChars(sceneJson, nullptr);

  std::shared_ptr<Window> windowPtr(Window::createOffscreen(width, height));
  Engine engine;
  engine.startOffscreen(windowPtr);
  Renderer::initFBO(width, height);

  Renderer::genMatrix(engine.getWorld());
  Renderer::BeginDraw();
  Renderer::drawMeshes(engine.getWorld());
  Renderer::EndDraw();

  std::vector<unsigned char> pixels = Renderer::capturePixels(width, height);
  stbi_write_png_to_func(pngWriteCallback, nullptr, width, height, 3,
                         pixels.data(), width * 3);

  env->ReleaseStringUTFChars(sceneJson, json);

  // Convertir a jbyteArray para Java
  jbyteArray result = env->NewByteArray((jsize)g_pngBuffer.size());
  env->SetByteArrayRegion(result, 0, (jsize)g_pngBuffer.size(),
                          (const jbyte *)g_pngBuffer.data());
  return result;
}

} // extern "C"
