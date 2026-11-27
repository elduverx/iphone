# Despliegue de Swiftcraft (ioscraft.app) en el VPS, igual que el resto de webs del servidor (ver hormigonesvalencia).
# Todas las órdenes del servidor van con el proyecto Compose "swiftcraft" (ver docker-compose.yml): nunca paran,
# borran ni limpian contenedores, imágenes o volúmenes de otros proyectos.
COMPOSE = docker compose -f docker-compose.yml

# Servidor y dominio (se pueden cambiar: make upload SERVER=usuario@host)
SERVER ?= root@187.127.232.55
SERVER_DIR ?= /opt/swiftcraft
DOMAIN ?= ioscraft.app
APP_BIND ?= 172.17.0.1
APP_PORT ?= 3070

.PHONY: help upload release env deploy build start stop restart status logs caddy-config clean

help:
	@echo "make upload        (en tu Mac) Copia el código al servidor, sin .env"
	@echo "make release       (en tu Mac) upload + make deploy en el servidor"
	@echo "make env           (en el servidor) Crea el .env; nunca sobrescribe uno existente"
	@echo "make deploy        Construye y actualiza la web"
	@echo "make start         Arranca el contenedor"
	@echo "make stop          Para el contenedor"
	@echo "make restart       Reinicia la web (tras cambiar SMTP_* o STRIPE_* en el .env)"
	@echo "make status        Estado del contenedor"
	@echo "make logs          Ver los logs"
	@echo "make caddy-config  Muestra el bloque para /opt/tipson/Caddyfile"
	@echo "make clean         Borra el contenedor y la imagen de este proyecto"

# En tu Mac. Solo toca $(SERVER_DIR) en el servidor; el .env de allí nunca se envía ni se borra.
upload:
	ssh $(SERVER) 'mkdir -p $(SERVER_DIR)'
	rsync -az --delete \
		--exclude=/.git --exclude=/node_modules --exclude=/dist --exclude=/.claude --exclude=/.vercel \
		--exclude=/marketing \
		--include=/.env.example --exclude='/.env*' \
		--exclude=.DS_Store \
		./ $(SERVER):$(SERVER_DIR)/
	@echo "✅ Código copiado a $(SERVER):$(SERVER_DIR)"

# En tu Mac: sube y reconstruye en un paso.
release: upload
	ssh -o ServerAliveInterval=30 $(SERVER) 'cd $(SERVER_DIR) && make deploy'

# En el servidor, una vez. Las claves (SMTP_PASS, STRIPE_*) se añaden a mano después.
env:
	@if [ -f .env ]; then echo "⚠️  .env ya existe: no lo toco."; exit 1; fi
	cp .env.example .env
	sed -i \
		-e "s|^APP_BIND=.*|APP_BIND=$(APP_BIND)|" \
		-e "s|^APP_PORT=.*|APP_PORT=$(APP_PORT)|" \
		.env
	chmod 600 .env
	@echo "✅ .env creado. Faltan las claves: nano .env (SMTP_*, STRIPE_*, VITE_*) y make deploy"

# Los VITE_* van dentro del HTML: si cambian, hace falta make deploy (no basta con restart).
deploy:
	$(COMPOSE) up -d --build
	@echo "✅ Swiftcraft desplegado en $(APP_BIND):$(APP_PORT)"

build:
	$(COMPOSE) build

start:
	$(COMPOSE) up -d

stop:
	$(COMPOSE) stop

restart:
	$(COMPOSE) up -d --force-recreate app

status:
	$(COMPOSE) ps

logs:
	$(COMPOSE) logs -f --tail=200 app

caddy-config:
	@echo ""
	@echo "# --- Bloque para /opt/tipson/Caddyfile ---"
	@echo "$(DOMAIN) {"
	@echo "    encode zstd gzip"
	@echo "    header {"
	@echo "        Strict-Transport-Security \"max-age=31536000\""
	@echo "        Referrer-Policy strict-origin-when-cross-origin"
	@echo "        -Server"
	@echo "    }"
	@echo "    reverse_proxy $(APP_BIND):$(APP_PORT)"
	@echo "}"
	@echo ""
	@echo "www.$(DOMAIN) {"
	@echo "    redir https://$(DOMAIN){uri} permanent"
	@echo "}"
	@echo "# -----------------------------------------"
	@echo ""

# Borra solo el contenedor y la imagen de este proyecto.
clean:
	$(COMPOSE) down --rmi local
