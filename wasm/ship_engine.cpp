// C ABI around the firing-order engine simulation (MIT, see LICENSE-firing-order)
// for use inside an AudioWorklet. Two huge slow twins, one per gondola of the ship:
// left output = left gondola, right output = right gondola, raw and dry at 48 kHz.
// All the colour (pipe resonances, plasma, turbine) is added by the worklet.
// Built with FIRING_ORDER_RATE=16000: the simulation runs at 32 kHz to stay cheap.
#define FIRING_ORDER_NO_APP
#include "firing-order.cpp"

namespace {

constexpr int MAXFRAMES = 1024;
constexpr double OUT = 48000;

// A giant two-cylinder diesel-like twin: it fires 270 then 450 degrees apart, a lopsided
// gallop, into very long wide pipes. At 1100-2700 rpm that is 18-45 firings a second.
EngineSpec gondolaSpec() {
    EngineSpec s;
    s.name = "Stellar Z2";
    s.blurb = "giant lopsided twin";
    s.cyl = {{0, 0, 1.10, -1}, {270, 0, 1.55, -1}};
    s.litres = 14; s.boreStroke = 0.85; s.compression = 12.5; s.idle = 1100; s.redline = 2900; s.inertia = 4;
    s.breath = 0.9; s.evo = 115; s.evc = 388; s.ivo = 340; s.ivc = 596; s.burnVar = 0.16; s.burnDur = 70;
    s.headerDia = 0.11;
    s.exhaust = {{1.9, 0.19, 1800, 0.97}, {1.1, 0.34, 1100, 0.93}, {0.8, 0.17, 2600, 0.97}};
    s.steep = 1.3; s.exNoise = 0.8; s.airHz = 5000; s.plenum = 16; s.runnerLen = 0.7; s.ductLen = 0.8;
    s.inLevel = 0.3; s.mechLevel = 0.35; s.crackle = 0.4; s.chatter = 0.02;
    s.block = {{320, 760, 1500}};
    s.pedalTime = 0.12;
    s.mass = 900; s.vmax = 360;
    return s;
}

struct Gondola {
    std::unique_ptr<Engine> engine;
    double rpmNow = 1100, rpmSet = 1100, dcX = 0, dcY = 0, prev = 0, last = 0;
    double miss[2] = {};

    // One simulation step (32 kHz), DC removed.
    double sample() {
        double exL, exR, in, mech;
        engine->step(exL, exR, in, mech);
        const double x = 0.5 * (exL + exR) + 0.55 * in + 0.8 * mech;
        dcY = x - dcX + 0.995 * dcY; dcX = x;
        return dcY;
    }
};

Gondola pod[2];
float out[MAXFRAMES * 2];
double gas = 0, gasNow = 0, health = 1, phase = 0;
Rng luck{0x2545F491u};

}  // namespace

extern "C" {

__attribute__((used)) int ship_init(int sampleRate) {
    for (int i = 0; i < 2; ++i) {
        pod[i] = Gondola();
        pod[i].engine = std::make_unique<Engine>(gondolaSpec(), true, 3 + 4 * i);
        pod[i].engine->warmStart();
    }
    gas = gasNow = 0; health = 1;
    return sampleRate == OUT ? 1 : 0;
}

__attribute__((used)) void ship_set(double rpmLeft, double rpmRight, double throttle, double fuelHealth) {
    pod[0].rpmSet = clampd(rpmLeft, 0, 3600);
    pod[1].rpmSet = clampd(rpmRight, 0, 3600);
    gas = clampd(throttle, 0, 1);
    health = clampd(fuelHealth, 0, 1);
}

// frames is at 48 kHz.
__attribute__((used)) float* ship_render(int frames) {
    if (!pod[0].engine) return out;
    if (frames > MAXFRAMES) frames = MAXFRAMES;
    const double dt = static_cast<double>(frames) / OUT;
    const bool dead = health <= 0;
    const double sick = dead ? 0 : clampd((0.12 - health) / 0.12, 0, 1);
    gasNow += ((dead ? 0 : gas) - gasNow) * clampd(dt / (dead ? 0.35 : 0.04), 0, 1);
    for (int g = 0; g < 2; ++g) {
        Gondola& p = pod[g];
        // Misfires as the tank runs dry. Dead: nothing fires and the crank winds down.
        for (int c = 0; c < 2; ++c) {
            if (p.miss[c] > 0) p.miss[c] -= dt;
            else if (sick > 0 && luck.uni() < dt * (0.3 + 2.0 * sick)) p.miss[c] = 0.08 + 0.25 * luck.uni();
            p.engine->setFiring(c, !dead && p.miss[c] <= 0);
        }
        const double target = dead ? 0 : p.rpmSet * (1 - 0.14 * sick * luck.uni());
        p.rpmNow += (target - p.rpmNow) * clampd(dt / (dead ? 0.55 : 0.03), 0, 1);
        p.engine->hold(p.rpmNow, gasNow, false, true, dt);
        // The simulation runs at two thirds of the output rate; interpolate up.
        double ph = phase;
        for (int n = 0; n < frames; ++n) {
            ph += SR / OUT;
            if (ph >= 1) { ph -= 1; p.prev = p.last; p.last = p.sample(); }
            out[2 * n + g] = static_cast<float>(p.prev + (p.last - p.prev) * ph);
        }
        if (g == 1) phase = ph;
    }
    return out;
}

}  // extern "C"
