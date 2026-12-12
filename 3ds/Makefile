DEVKITPRO ?= /opt/devkitpro
DEVKITARM := $(DEVKITPRO)/devkitARM
PREFIX := $(DEVKITARM)/bin/arm-none-eabi-
CC := $(PREFIX)gcc
ARCH := -march=armv6k -mtune=mpcore -mfloat-abi=hard -mtp=soft
CFLAGS := -g -Wall -O2 -mword-relocations $(ARCH) -I$(DEVKITPRO)/libctru/include -D__3DS__
LDFLAGS := -specs=3dsx.specs -g $(ARCH)
LIBS := -L$(DEVKITPRO)/libctru/lib -lcitro2d -lcitro3d -lctru -lm

all: gta3ds.cia

build/main.o: source/main.c
	@mkdir -p build
	$(CC) $(CFLAGS) -c $< -o $@

gta3ds.elf: build/main.o
	$(CC) $(LDFLAGS) $< $(LIBS) -o $@

gta3ds.3dsx: gta3ds.elf
	3dsxtool $< $@

gta3ds.smdh: icon.png
	smdhtool --create "GTA VI" "GTA VI 3DS" "Fan build" icon.png $@

gta3ds.bnr: banner.png banner.wav
	bannertool makebanner -i banner.png -a banner.wav -o $@

gta3ds.cia: gta3ds.elf gta3ds.smdh gta3ds.bnr app.rsf
	makerom -f cia -o $@ -target t -elf gta3ds.elf -rsf app.rsf -icon gta3ds.smdh -banner gta3ds.bnr -exefslogo

clean:
	rm -rf build gta3ds.elf gta3ds.3dsx gta3ds.cia gta3ds.smdh gta3ds.bnr
