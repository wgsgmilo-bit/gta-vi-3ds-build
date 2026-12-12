// GTA VI 3DS - small homebrew build (libctru + citro2d)
#include <3ds.h>
#include <citro2d.h>
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>

#define MAPW 1400.0f
#define MAPH 900.0f

static u32 C(int r, int g, int b) { return C2D_Color32(r, g, b, 255); }
static float clampf(float v, float a, float b) { return v < a ? a : (v > b ? b : v); }
static float distf(float ax, float ay, float bx, float by) { float dx = ax - bx, dy = ay - by; return sqrtf(dx * dx + dy * dy); }

static C2D_TextBuf gBuf;
static C2D_Text gTxt;

static void text(float x, float y, float s, const char *str, u32 clr)
{
    C2D_TextBufClear(gBuf);
    C2D_TextParse(&gTxt, gBuf, str);
    C2D_TextOptimize(&gTxt);
    C2D_DrawText(&gTxt, C2D_AlignLeft, x, y, 0.5f, s, s);
    (void)clr;
}

static void textc(float x, float y, float s, const char *str, u32 clr)
{
    C2D_TextBufClear(gBuf);
    C2D_TextParse(&gTxt, gBuf, str);
    C2D_TextOptimize(&gTxt);
    C2D_DrawText(&gTxt, C2D_AlignCenter, x, y, 0.5f, s, s);
    (void)clr;
}

// ---- world ----
typedef struct { float x, y, w, h; int c; } Block;
static Block blocks[64];
static int nBlocks = 0;

typedef struct { float x, y, ang, speed; int color; int used; } Car;
static Car cars[6];

typedef struct { float x, y, ang; int alive; int cop; float cd; } Ped;
static Ped peds[10];

typedef struct { float x, y, vx, vy, life; int hostile; } Bullet;
static Bullet bullets[48];

static float px = 240, py = 330, aimx = 1, aimy = 0;
static int inCar = -1, hp = 100, cash = 250, wanted = 0, mission = 0;
static float camx = 0, camy = 0, crimeT = 0, deadT = 0;
static int dead = 0, frames = 0;
static u64 lastTick = 0;
static float fps = 60;

static int hitsBlock(float x, float y, float r)
{
    for (int i = 0; i < nBlocks; i++) {
        Block *b = &blocks[i];
        if (x + r > b->x && x - r < b->x + b->w && y + r > b->y && y - r < b->y + b->h) return 1;
    }
    return 0;
}

static void initWorld(void)
{
    nBlocks = 0;
    for (int gy = 0; gy < 4; gy++) {
        for (int gx = 0; gx < 6; gx++) {
            if ((gx == 2 && gy == 1) || (gx == 4 && gy == 2) || (gx == 1 && gy == 3)) continue;
            Block *b = &blocks[nBlocks++];
            b->x = 100 + gx * 210;
            b->y = 90 + gy * 190;
            b->w = 130;
            b->h = 110;
            b->c = (gx * 3 + gy) % 4;
        }
    }

    for (int i = 0; i < 6; i++) { cars[i].used = 0; cars[i].speed = 0; }
    cars[0].x = 300; cars[0].y = 300; cars[0].ang = 0; cars[0].color = 0; cars[0].used = 1;
    cars[1].x = 560; cars[1].y = 470; cars[1].ang = 1.57f; cars[1].color = 1; cars[1].used = 1;
    cars[2].x = 880; cars[2].y = 300; cars[2].ang = 3.14f; cars[2].color = 2; cars[2].used = 1;
    cars[3].x = 1080; cars[3].y = 640; cars[3].ang = 0.7f; cars[3].color = 3; cars[3].used = 1;

    for (int i = 0; i < 10; i++) {
        peds[i].alive = 0;
        peds[i].cop = 0;
        peds[i].cd = 0;
    }
    for (int i = 0; i < 6; i++) {
        peds[i].x = 180 + (float)((i * 137) % 900);
        peds[i].y = 160 + (float)((i * 211) % 600);
        peds[i].ang = (float)i;
        peds[i].alive = 1;
    }

    for (int i = 0; i < 48; i++) bullets[i].life = 0;
    px = 240; py = 330; hp = 100; cash = 250; wanted = 0; mission = 0;
    inCar = -1; dead = 0; deadT = 0; crimeT = 0;
}

static void spawnCop(void)
{
    for (int i = 6; i < 10; i++) {
        if (!peds[i].alive) {
            float a = (float)(rand() % 628) / 100.0f;
            peds[i].x = px + cosf(a) * 220;
            peds[i].y = py + sinf(a) * 220;
            peds[i].alive = 1;
            peds[i].cop = 1;
            peds[i].cd = 1.0f;
            return;
        }
    }
}

static void shoot(void)
{
    for (int i = 0; i < 48; i++) {
        if (bullets[i].life <= 0) {
            bullets[i].x = px + aimx * 10;
            bullets[i].y = py + aimy * 10;
            bullets[i].vx = aimx * 420;
            bullets[i].vy = aimy * 420;
            bullets[i].life = 0.7f;
            bullets[i].hostile = 0;
            return;
        }
    }
}

static void update(float dt)
{
    u32 kDown = hidKeysDown();
    u32 kHeld = hidKeysHeld();
    circlePosition cp;
    hidCircleRead(&cp);
    float ix = cp.dx / 156.0f, iy = cp.dy / 156.0f;
    if (fabsf(ix) < 0.15f) ix = 0;
    if (fabsf(iy) < 0.15f) iy = 0;

    if (dead) {
        deadT -= dt;
        if (deadT <= 0) {
            dead = 0; hp = 100; wanted = 0; cash -= 100; if (cash < 0) cash = 0;
            px = 240; py = 330; inCar = -1;
        }
        return;
    }

    if (inCar >= 0) {
        Car *c = &cars[inCar];
        if (kHeld & KEY_A) c->speed += 260 * dt;
        if (kHeld & KEY_B) c->speed -= 340 * dt;
        c->speed = clampf(c->speed, -90, 300);
        c->speed *= (1.0f - 0.6f * dt);
        c->ang += ix * 2.2f * dt * clampf(fabsf(c->speed) / 80.0f, 0, 1) * (c->speed < 0 ? -1 : 1);
        float nx = c->x + cosf(c->ang) * c->speed * dt;
        float ny = c->y + sinf(c->ang) * c->speed * dt;
        if (nx < 10 || ny < 10 || nx > MAPW - 10 || ny > MAPH - 10 || hitsBlock(nx, ny, 16)) {
            c->speed = -c->speed * 0.25f;
        } else {
            c->x = nx; c->y = ny;
        }
        px = c->x; py = c->y;
        if (kDown & KEY_A) { inCar = -1; px = c->x + 26; py = c->y; }
    } else {
        float sp = (kHeld & KEY_B) ? 150 : 95;
        float nx = px + ix * sp * dt;
        float ny = py + iy * sp * dt;
        if (fabsf(ix) > 0.1f || fabsf(iy) > 0.1f) {
            float m = sqrtf(ix * ix + iy * iy);
            aimx = ix / m; aimy = iy / m;
        }
        if (nx > 10 && nx < MAPW - 10 && !hitsBlock(nx, py, 8)) px = nx;
        if (ny > 10 && ny < MAPH - 10 && !hitsBlock(px, ny, 8)) py = ny;

        if (kDown & KEY_A) {
            for (int i = 0; i < 6; i++) {
                if (cars[i].used && distf(px, py, cars[i].x, cars[i].y) < 34) {
                    inCar = i;
                    break;
                }
            }
        }
    }

    if (kDown & KEY_B) shoot();

    for (int i = 0; i < 48; i++) {
        if (bullets[i].life <= 0) continue;
        bullets[i].life -= dt;
        bullets[i].x += bullets[i].vx * dt;
        bullets[i].y += bullets[i].vy * dt;
        if (bullets[i].x < 0 || bullets[i].y < 0 || bullets[i].x > MAPW || bullets[i].y > MAPH) bullets[i].life = 0;
        for (int j = 0; j < 10; j++) {
            if (!peds[j].alive) continue;
            if (distf(bullets[i].x, bullets[i].y, peds[j].x, peds[j].y) < 10) {
                peds[j].alive = 0;
                bullets[i].life = 0;
                wanted = wanted < 5 ? wanted + 1 : 5;
                crimeT = 0;
                if (peds[j].cop) cash += 0;
            }
        }
    }

    for (int i = 0; i < 10; i++) {
        if (!peds[i].alive) continue;
        float d = distf(px, py, peds[i].x, peds[i].y);
        if (peds[i].cop) {
            if (d > 26) {
                float a = atan2f(py - peds[i].y, px - peds[i].x);
                peds[i].x += cosf(a) * 70 * dt;
                peds[i].y += sinf(a) * 70 * dt;
            } else {
                hp -= (int)(22 * dt);
                if (hp <= 0) { dead = 1; deadT = 2.5f; }
            }
        } else {
            peds[i].ang += dt * 0.8f;
            peds[i].x += cosf(peds[i].ang) * 18 * dt;
            peds[i].y += sinf(peds[i].ang) * 18 * dt;
            if (hitsBlock(peds[i].x, peds[i].y, 6)) peds[i].ang += 2.0f;
        }
    }

    if (wanted > 0) {
        crimeT += dt;
        if (crimeT > 2.0f) { crimeT = 0; spawnCop(); }
    }

    if (mission == 0 && distf(px, py, 1180, 700) < 30) {
        mission = 1; cash += 500;
    }

    camx = clampf(px - 200, 0, MAPW - 400);
    camy = clampf(py - 120, 0, MAPH - 240);
}

static void drawWorld(void)
{
    C2D_DrawRectSolid(0, 0, 0, 400, 240, C(46, 96, 52));
    C2D_DrawRectSolid(1250 - camx, 0, 0, 150, 240, C(20, 70, 120));
    C2D_DrawRectSolid(1240 - camx, 0, 0, 12, 240, C(226, 210, 160));

    for (int gx = 0; gx < 7; gx++) {
        float x = 60 + gx * 210 - camx;
        C2D_DrawRectSolid(x, 0, 0, 80, 240, C(58, 58, 66));
    }
    for (int gy = 0; gy < 5; gy++) {
        float y = 50 + gy * 190 - camy;
        C2D_DrawRectSolid(0, y, 0, 400, 80, C(58, 58, 66));
    }

    for (int i = 0; i < nBlocks; i++) {
        Block *b = &blocks[i];
        float x = b->x - camx, y = b->y - camy;
        if (x < -160 || y < -160 || x > 420 || y > 260) continue;
        u32 roof = b->c == 0 ? C(232, 214, 190) : b->c == 1 ? C(214, 160, 170) : b->c == 2 ? C(160, 210, 200) : C(200, 200, 220);
        C2D_DrawRectSolid(x + 5, y + 7, 0, b->w, b->h, C(20, 20, 26));
        C2D_DrawRectSolid(x, y, 0, b->w, b->h, roof);
        C2D_DrawRectSolid(x + 12, y + 12, 0, b->w - 24, 18, C(255, 255, 255));
        C2D_DrawRectSolid(x + 12, y + b->h - 26, 0, b->w - 24, 14, C(120, 120, 140));
    }

    // mission marker
    if (mission == 0) {
        float mx = 1180 - camx, my = 700 - camy;
        C2D_DrawCircleSolid(mx, my, 0, 14, C(255, 200, 60));
        C2D_DrawCircleSolid(mx, my, 0, 8, C(255, 240, 180));
    }

    for (int i = 0; i < 6; i++) {
        if (!cars[i].used) continue;
        Car *c = &cars[i];
        float x = c->x - camx, y = c->y - camy;
        if (x < -40 || y < -40 || x > 440 || y > 280) continue;
        u32 body = c->color == 0 ? C(235, 235, 240) : c->color == 1 ? C(200, 50, 70) : c->color == 2 ? C(60, 120, 210) : C(240, 200, 70);
        float ca = cosf(c->ang), sa = sinf(c->ang);
        float hw = 22, hh = 10;
        float x0 = x + ca * hw - sa * hh, y0 = y + sa * hw + ca * hh;
        float x1 = x + ca * hw + sa * hh, y1 = y + sa * hw - ca * hh;
        float x2 = x - ca * hw + sa * hh, y2 = y - sa * hw - ca * hh;
        float x3 = x - ca * hw - sa * hh, y3 = y - sa * hw + ca * hh;
        C2D_DrawTriangle(x0, y0, x1, y1, x2, y2, body, 0);
        C2D_DrawTriangle(x0, y0, x2, y2, x3, y3, body, 0);
        C2D_DrawCircleSolid(x + ca * 4, y + sa * 4, 0, 5, C(30, 40, 60));
    }

    for (int i = 0; i < 10; i++) {
        if (!peds[i].alive) continue;
        float x = peds[i].x - camx, y = peds[i].y - camy;
        if (x < -20 || y < -20 || x > 420 || y > 260) continue;
        C2D_DrawCircleSolid(x, y, 0, 7, peds[i].cop ? C(40, 60, 130) : C(220, 90, 110));
        C2D_DrawCircleSolid(x, y - 6, 0, 4, C(230, 200, 170));
    }

    for (int i = 0; i < 48; i++) {
        if (bullets[i].life <= 0) continue;
        C2D_DrawCircleSolid(bullets[i].x - camx, bullets[i].y - camy, 0, 2, C(255, 230, 140));
    }

    if (inCar < 0) {
        float x = px - camx, y = py - camy;
        C2D_DrawCircleSolid(x, y, 0, 8, C(240, 230, 210));
        C2D_DrawCircleSolid(x, y - 7, 0, 5, C(220, 190, 160));
        C2D_DrawCircleSolid(x + aimx * 12, y + aimy * 12, 0, 3, C(30, 30, 40));
    }

    // HUD
    C2D_DrawRectSolid(8, 8, 0, 120, 8, C(20, 20, 26));
    C2D_DrawRectSolid(8, 8, 0, 120.0f * (hp / 100.0f), 8, hp > 30 ? C(70, 220, 130) : C(240, 60, 80));
    char buf[64];
    snprintf(buf, sizeof(buf), "$%d", cash);
    text(8, 20, 0.55f, buf, C(255, 255, 255));
    for (int i = 0; i < 5; i++) {
        C2D_DrawCircleSolid(330 + i * 12, 14, 0, 4, i < wanted ? C(255, 200, 60) : C(90, 90, 100));
    }
    if (mission == 0) text(8, 220, 0.45f, "REACH THE PIER", C(255, 220, 120));
    else text(8, 220, 0.45f, "MISSION PASSED - FREE ROAM", C(140, 240, 160));
    if (dead) {
        C2D_DrawRectSolid(0, 0, 0, 400, 240, C(40, 0, 10));
        textc(200, 110, 1.2f, "WASTED", C(255, 60, 80));
    }
}

static void drawBottom(void)
{
    C2D_DrawRectSolid(0, 0, 0, 320, 240, C(255, 79, 168));
    C2D_DrawRectSolid(0, 0, 0, 320, 60, C(255, 120, 190));

    // V
    C2D_DrawTriangle(70, 40, 110, 40, 160, 150, C(120, 160, 255), 0);
    C2D_DrawTriangle(70, 40, 160, 150, 120, 150, C(120, 160, 255), 0);
    C2D_DrawTriangle(210, 40, 250, 40, 200, 150, C(150, 110, 255), 0);
    C2D_DrawTriangle(210, 40, 200, 150, 160, 150, C(150, 110, 255), 0);
    C2D_DrawRectSolid(250, 40, 0, 26, 110, C(255, 160, 80));

    textc(160, 78, 0.9f, "grand", C(255, 255, 255));
    textc(160, 96, 0.9f, "theft", C(255, 255, 255));
    textc(160, 114, 0.9f, "auto", C(255, 255, 255));

    C2D_DrawRectSolid(0, 160, 0, 320, 80, C(20, 10, 26));
    char buf[64];
    snprintf(buf, sizeof(buf), "FPS %d", (int)(fps + 0.5f));
    text(12, 170, 0.55f, buf, C(80, 240, 210));
    snprintf(buf, sizeof(buf), "ENT %d", 6 + 10);
    text(12, 190, 0.55f, buf, C(255, 255, 255));
    snprintf(buf, sizeof(buf), "WANTED %d", wanted);
    text(12, 210, 0.55f, buf, C(255, 200, 90));
    text(170, 170, 0.55f, "LEONIDA", C(255, 120, 190));
    text(170, 190, 0.55f, mission ? "1/1" : "0/1", C(255, 255, 255));
    text(170, 210, 0.45f, "C-STICK AIM", C(180, 160, 200));
}

int main(int argc, char **argv)
{
    (void)argc; (void)argv;
    gfxInitDefault();
    C3D_Init(C3D_DEFAULT_CMDBUF_SIZE);
    C2D_Init(C2D_DEFAULT_MAX_OBJECTS);
    C2D_Prepare();
    C3D_RenderTarget *top = C2D_CreateScreenTarget(GFX_TOP, GFX_LEFT);
    C3D_RenderTarget *bot = C2D_CreateScreenTarget(GFX_BOTTOM, GFX_LEFT);
    gBuf = C2D_TextBufNew(4096);
    srand(7);
    initWorld();
    lastTick = osGetTime();

    while (aptMainLoop()) {
        hidScanInput();
        if (hidKeysDown() & KEY_START) break;
        u64 now = osGetTime();
        float dt = (float)(now - lastTick) / 1000.0f;
        lastTick = now;
        if (dt > 0.05f) dt = 0.05f;
        if (dt < 0.001f) dt = 0.001f;
        frames++;
        if (frames >= 20) {
            fps = 1.0f / dt;
            frames = 0;
        }
        update(dt);

        C3D_FrameBegin(C3D_FRAME_SYNCDRAW);
        C2D_TargetClear(top, C(10, 14, 24));
        C2D_SceneBegin(top);
        drawWorld();
        C2D_TargetClear(bot, C(20, 10, 26));
        C2D_SceneBegin(bot);
        drawBottom();
        C3D_FrameEnd(0);
    }

    C2D_TextBufDelete(gBuf);
    C2D_Fini();
    C3D_Fini();
    gfxExit();
    return 0;
}
