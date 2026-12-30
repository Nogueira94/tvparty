.PHONY: help up up-public down status logs check-image

PORT ?= 8080
DOMAIN ?=
# The address of this machine on the Wi-Fi: Linux first, then macOS. With a VPN on, say it yourself: make up LAN_IP=192.168.0.10
LAN_IP ?= $(or $(shell ip -4 route get 1.1.1.1 2>/dev/null | sed -n 's/.* src \([0-9.]*\).*/\1/p'),$(shell ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null))
export PORT DOMAIN LAN_IP

# More Compose files, for what lives outside this repository: make up WITH=../somewhere/compose.yaml
WITH ?=
MORE := $(foreach file,$(WITH),-f $(file))

HOME_FILES := docker compose -f compose.yaml -f compose.override.yaml $(MORE)
PUBLIC := docker compose -f compose.yaml -f compose.public.yaml $(MORE) $(if $(DOMAIN),--profile caddy)

help:
	@echo "make up                        play at home: this computer or a Raspberry Pi"
	@echo "make up-public                 on a server, behind the proxy it already has"
	@echo "make up-public DOMAIN=a.com    on a server, with a proxy and HTTPS included"
	@echo "make status | logs | down      look at it, read what it says, stop it"
	@echo "make check-image               build the image and play every game against it"

up:
	$(HOME_FILES) up --detach --build --wait
	@echo
	@echo "TV:     http://localhost:$(PORT)"
	@echo "Phones: http://$(or $(LAN_IP),ADDRESS-OF-THIS-MACHINE):$(PORT)/join"

up-public:
	$(PUBLIC) up --detach --build --wait
	@echo
	@echo "$(if $(DOMAIN),https://$(DOMAIN),Point your proxy to http://127.0.0.1:$(PORT) and allow WebSocket on /socket.io)"

# The profile is named so that Caddy stops too
down:
	docker compose -f compose.yaml -f compose.public.yaml $(MORE) --profile caddy down

status:
	docker compose ps --all

logs:
	docker compose logs --follow --tail 100

check-image:
	node scripts/check-image.mjs
