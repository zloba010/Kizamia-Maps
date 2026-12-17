.PHONY: dev build-config deploy docker clean

dev:
	go run dev/server.go

build-config:
	python3 scripts/build_config.py

deploy: build-config
	git add -A
	git commit -m "deploy: $(shell date '+%Y-%m-%d %H:%M:%S')" || echo "Нечего коммитить"
	git push origin main

docker:
	docker build -t my-maps .
	docker run --rm -p 8080:8080 my-maps

clean:
	rm -f assets/js/config.js
