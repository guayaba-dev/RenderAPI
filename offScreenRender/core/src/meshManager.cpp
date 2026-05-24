#include <core/components.h>
#include <core/meshManager.h>
#include <iostream>
#include <string>
#include <vector>

#include <core/pch.hpp>

#define TINYOBJLOADER_IMPLEMENTATION
#include <tiny_obj_loader.h>

void MeshManager::loadMesh(const std::string &name, const float vertices[],
                           const int vertexSize, MeshComponent &mesh) {

  glGenVertexArrays(1, &mesh.vao);
  glGenBuffers(1, &mesh.vbo);

  glBindVertexArray(mesh.vao);

  glBindBuffer(GL_ARRAY_BUFFER, mesh.vbo);
  glBufferData(GL_ARRAY_BUFFER, vertexSize, vertices, GL_STATIC_DRAW);

  glVertexAttribPointer(0, 3, GL_FLOAT, GL_FALSE, sizeof(float) * 5, (void *)0);
  glEnableVertexAttribArray(0);

  glVertexAttribPointer(1, 2, GL_FLOAT, GL_FALSE, sizeof(float) * 5,
                        (void *)(sizeof(float) * 3));
  glEnableVertexAttribArray(1);

  glBindVertexArray(1);
}

void MeshManager::loadNormalMesh(const std::string &name,
                                 const float vertices[], const int vertexSize,
                                 MeshComponent &mesh) {

  glGenVertexArrays(1, &mesh.vao);
  glGenBuffers(1, &mesh.vbo);

  glBindVertexArray(mesh.vao);

  glBindBuffer(GL_ARRAY_BUFFER, mesh.vbo);
  glBufferData(GL_ARRAY_BUFFER, vertexSize, vertices, GL_STATIC_DRAW);

  glVertexAttribPointer(0, 3, GL_FLOAT, GL_FALSE, sizeof(float) * 6, (void *)0);
  glEnableVertexAttribArray(0);

  glVertexAttribPointer(1, 3, GL_FLOAT, GL_FALSE, sizeof(float) * 6,
                        (void *)(sizeof(float) * 3));
  glEnableVertexAttribArray(1);

  glBindVertexArray(1);
}

bool MeshManager::loadObj(const std::string &path, MeshComponent &mesh) {

  std::cerr << "[OBJ] init load: " << path << '\n';

  tinyobj::attrib_t attrib_t;
  std::vector<tinyobj::shape_t> shapes;
  std::vector<tinyobj::material_t> material_t;
  std::string warn, err;

  std::cerr << "[OBJ] calling loadobj: " << path << '\n';

  bool ok = tinyobj::LoadObj(&attrib_t, &shapes, &material_t, &warn, &err,
                             path.c_str());

  std::cerr << "[OBJ] calling return: " << path << '\n';

  if (!warn.empty())
    std::cerr << "[OBJ] warn: " << warn << '\n';
  if (!err.empty())
    std::cerr << "[OBJ] err: " << err << '\n';
  if (!ok)
    return false;

  std::vector<float> vertices;
  for (auto &shape : shapes) {

    for (auto &index : shape.mesh.indices) {

      vertices.push_back(attrib_t.vertices[3 * index.vertex_index + 0]);
      vertices.push_back(attrib_t.vertices[3 * index.vertex_index + 1]);
      vertices.push_back(attrib_t.vertices[3 * index.vertex_index + 2]);

      if (index.normal_index >= 0) {
        vertices.push_back(attrib_t.normals[3 * index.normal_index + 0]);
        vertices.push_back(attrib_t.normals[3 * index.normal_index + 1]);
        vertices.push_back(attrib_t.normals[3 * index.normal_index + 2]);
      } else {
        vertices.push_back(0.f);
        vertices.push_back(1.f);
        vertices.push_back(0.f);
      }
    }
  }

  mesh.vertexCount = (int)vertices.size() / 6;

  glGenVertexArrays(1, &mesh.vao);
  glGenBuffers(1, &mesh.vbo);

  glBindVertexArray(mesh.vao);
  glBindBuffer(GL_ARRAY_BUFFER, mesh.vbo);
  glBufferData(GL_ARRAY_BUFFER, vertices.size() * sizeof(float),
               vertices.data(), GL_STATIC_DRAW);

  glVertexAttribPointer(0, 3, GL_FLOAT, GL_FALSE, sizeof(float) * 6, (void *)0);
  glEnableVertexAttribArray(0);

  glVertexAttribPointer(1, 3, GL_FLOAT, GL_FALSE, sizeof(float) * 6,
                        (void *)(sizeof(float) * 3));
  glEnableVertexAttribArray(1);

  glBindVertexArray(1);

  return true;
}
