#include "fwd.hpp"
#include <GL/gl.h>
#include <core/pch.hpp>

#include <iostream>
#include <memory>

#include <core/components.h>
#include <core/materialBinders.h>
#include <core/renderer.h>
#include <core/system.h>
#include <vector>

static glm::mat4 m_view = glm::mat4(1.f);
static glm::mat4 m_projection = glm::mat4(1.f);

std::weak_ptr<Window> Renderer::windowPtr;
entt::entity Renderer::activeCamera = entt::null;

// FBO
unsigned int Renderer::fbo = 0;
unsigned int Renderer::fboTexture = 0;
unsigned int Renderer::rbo = 0;

int Renderer::fboWidth = 0;
int Renderer::fboHeight = 0;

void printMat4(const glm::mat4 &m, const std::string &name) {
  std::cerr << name << ":\n";
  for (int i = 0; i < 4; i++) {
    std::cerr << m[i].x << " " << m[i].y << " " << m[i].z << " " << m[i].w
              << "\n";
  }
  std::cerr << std::endl;
}

void Renderer::setActiveCamera(entt::entity &cam) { activeCamera = cam; };

void Renderer::initFBO(int width, int height) {
  fboWidth = width;
  fboHeight = height;

  // Crear framebuffer
  glGenFramebuffers(1, &fbo);
  glBindFramebuffer(GL_FRAMEBUFFER, fbo);
  std::cerr << "FBO: " << fbo << "\n";

  // Textura donde se renderiza
  glGenTextures(1, &fboTexture);
  glBindTexture(GL_TEXTURE_2D, fboTexture);
  glTexImage2D(GL_TEXTURE_2D, 0, GL_RGB, width, height, 0, GL_RGB,
               GL_UNSIGNED_BYTE, NULL);
  glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_LINEAR);
  glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_LINEAR);
  glFramebufferTexture2D(GL_FRAMEBUFFER, GL_COLOR_ATTACHMENT0, GL_TEXTURE_2D,
                         fboTexture, 0);
  std::cerr << "FBOtex: " << fboTexture << "\n";

  // Renderbuffer para profundidad
  glGenRenderbuffers(1, &rbo);
  glBindRenderbuffer(GL_RENDERBUFFER, rbo);
  glRenderbufferStorage(GL_RENDERBUFFER, GL_DEPTH_COMPONENT24, width, height);
  glFramebufferRenderbuffer(GL_FRAMEBUFFER, GL_DEPTH_ATTACHMENT,
                            GL_RENDERBUFFER, rbo);
  std::cerr << "RBO: " << rbo << "\n";

  if (glCheckFramebufferStatus(GL_FRAMEBUFFER) != GL_FRAMEBUFFER_COMPLETE)
    std::cerr << "RENDERER::ERROR::FBO_INCOMPLETE\n";

  glBindFramebuffer(GL_FRAMEBUFFER, 0);
}

std::vector<unsigned char> Renderer::capturePixels(int width, int height) {

  glBindFramebuffer(GL_FRAMEBUFFER, fbo);

  std::vector<unsigned char> pixels(width * height * 3);
  glReadPixels(0, 0, width, height, GL_RGB, GL_UNSIGNED_BYTE, pixels.data());

  glBindFramebuffer(GL_FRAMEBUFFER, 0);

  // OpenGL devuelve la imagen invertida verticalmente, la corregimos
  std::vector<unsigned char> flipped(width * height * 3);
  for (int y = 0; y < height; y++) {
    memcpy(&flipped[y * width * 3], &pixels[(height - 1 - y) * width * 3],
           width * 3);
  }
  return flipped;
}

void Renderer::BeginDraw() {
  std::shared_ptr<Window> spWindow = windowPtr.lock();

  if (!spWindow)
    return;

  if (spWindow->isOffscreen()) {
    glBindFramebuffer(GL_FRAMEBUFFER, fbo);
    glViewport(0, 0, fboWidth, fboHeight);
    glEnable(GL_DEPTH_TEST);
  } else {
    glBindFramebuffer(GL_FRAMEBUFFER, 0);
    glfwPollEvents();
  }
  glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);
}

void Renderer::EndDraw() {

  std::shared_ptr<Window> spWindow = windowPtr.lock();

  if (!spWindow)
    return;

  if (spWindow->isOffscreen()) {
    glFlush();
    glBindFramebuffer(GL_FRAMEBUFFER, 0);
  } else {
    glfwSwapBuffers(spWindow->getWindow());
  }
}

void Renderer::genMatrix(entt::registry &world) {
  if (activeCamera == entt::null)
    return;

  std::shared_ptr<Window> spWindow = windowPtr.lock();

  if (!spWindow)
    return;

  auto &camera = world.get<CameraComponent>(activeCamera);
  auto &transform = world.get<TransformComponent>(activeCamera);

  m_view = System::getCameraView(camera, transform);
  m_projection =
      System::getCameraProjection(camera, spWindow->getAspectRatio());
}

void bindMesh(const MeshComponent &mesh) {
  glBindVertexArray(mesh.vao);
  glBindBuffer(GL_ARRAY_BUFFER, mesh.vbo);

  if (mesh.eao != 0) {
    glBindBuffer(GL_ELEMENT_ARRAY_BUFFER, mesh.eao);
  }
}

void drawMesh(const MeshComponent &mesh) {
  if (mesh.eao == 0) {
    glDrawArrays(GL_TRIANGLES, 0, mesh.vertexCount);
    return;
  }
  glDrawElements(GL_TRIANGLES, mesh.indexCount, GL_UNSIGNED_INT, (void *)0);
}

void Renderer::drawMeshes(entt::registry &world) {
  if (activeCamera == entt::null)
    return;

  printMat4(m_view, "m_view");
  printMat4(m_projection, "m_projection");

  std::vector<MaterialBinder::lightData> lights;
  auto lightView = world.view<LightComponent, TransformComponent>();
  for (auto [entity, light, transform] : lightView.each()) {
    lights.push_back({transform.position, light.color, light.intensity});
  }

  auto &camTransform = world.get<TransformComponent>(activeCamera);

  auto phongView =
      world.view<PhongMaterial, MeshComponent, TransformComponent>();

  for (auto [entity, material, mesh, transform] : phongView.each()) {
    std::cerr << "phongView\n";

    MaterialBinder::bind(material, transform.modelMatrix, m_view, m_projection,
                         camTransform.position, lights);
    bindMesh(mesh);
    drawMesh(mesh);
  }

  auto view = world.view<UnlitMaterial, MeshComponent, TransformComponent>();
  std::cerr << "view size: " << view.size_hint() << '\n';
  for (auto [entity, material, mesh, transform] : view.each()) {
    std::cerr << "UnlitMaterial\n";

    printMat4(transform.modelMatrix, "scaledModel");

    MaterialBinder::bind(material, transform.modelMatrix, m_view, m_projection);
    bindMesh(mesh);
    drawMesh(mesh);
  }
}
