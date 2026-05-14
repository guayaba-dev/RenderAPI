#include <GLFW/glfw3.h>
#include <core/pch.hpp>
#include <cstddef>
#include <iostream>

#include <core/window.h>

Window::Window(int width, int height) {
  glfwInit();
  setProfile();
  createWindow();
  glfwMakeContextCurrent(window);
  setGLAD();
  glEnable(GL_DEPTH_TEST);
  glViewport(0, 0, width, height);
  setCallBacks();
}

void Window::createWindow() {
  window = glfwCreateWindow(width, height, "GAME-ENGINE", NULL, NULL);

  if (!window)
    std::cerr << "WINDOW::ERROR::WINDOW_CREATION\n";
}

Window *Window::createOffscreen(int width, int height) {

  Window *w = new Window();

  w->width = width;
  w->height = height;
  w->offscreen = true;

  glfwInit();
  glfwInitHint(GLFW_PLATFORM, GLFW_PLATFORM_X11);
  glfwWindowHint(GLFW_VISIBLE, GLFW_FALSE);
  w->setProfile();

  w->window = glfwCreateWindow(width, height, "offscreen", NULL, NULL);

  if (!w->window)
    std::cerr << "WINDOW::ERROR::offscreen_creation\n";

  glfwMakeContextCurrent(w->window);
  w->setGLAD();
  glEnable(GL_DEPTH_TEST);
  glViewport(0, 0, width, height);

  return w;
}

void Window::setProfile() {

  glfwWindowHint(GLFW_CONTEXT_VERSION_MAJOR, 3);
  glfwWindowHint(GLFW_CONTEXT_VERSION_MINOR, 3);
  glfwWindowHint(GLFW_OPENGL_PROFILE, GLFW_OPENGL_CORE_PROFILE);

  std::cerr << "check setProfile\n";
}

void Window::setGLAD() {
  if (!gladLoadGLLoader((GLADloadproc)glfwGetProcAddress)) {
    std::cerr << "WINDOW::ERROR::UNABLE_TO_INITIATE_GLAD\n";
  }
}

void Window::setCallBacks() {
  glfwSetWindowSizeCallback(window, Window::windowSizeCallBack);
}

void Window::windowSizeCallBack(GLFWwindow *window, int width, int height) {
  glViewport(0, 0, width, height);
}

Window::~Window() {
  std::cerr << "WINDOW::DESTRUCTOR_CALL\n";
  glfwDestroyWindow(window);
  glfwTerminate();
}
