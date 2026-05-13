.PHONY: frontend backend start stop

frontend:
	cd FrontEnd && npm run dev

run-backend:
	java -jar RenderAPIbackend/target/RenderAPIbackend-0.0.1-SNAPSHOT.jar

build-backend:
	cd RenderAPIbackend && ./mvnw clean package -DskipTests

build-engine:
	cd offScreenRender && cmake --build build/ --target render_bridge

build:
	cd RenderAPIbackend && ./mvnw clean package -DskipTests
	cd offScreenRender && cmake --build build/ --target render_bridge

stop:
	pkill -f "npm run dev" || true
	pkill -f "spring-boot:run" || true

start:
	cd FrontEnd && npm run dev &
	cd RenderAPIbackend && ./mvnw spring-boot:run &
