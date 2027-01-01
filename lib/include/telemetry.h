#ifndef ACERCONTROL_TELEMETRY_H
#define ACERCONTROL_TELEMETRY_H

#include <stdint.h>

#include "context.h"

#ifdef __cplusplus
extern "C" {
#endif

typedef struct {
    uint32_t raw_state;       /* DCHU _DSM 0x77 integer return */
    uint8_t state_mode;       /* Bits [7:0]: BAEE >> 1 */
    uint8_t state_start;      /* Bits [15:8]: BSCP (start threshold %) */
    uint8_t state_stop;       /* Bits [23:16]: BTCP (stop threshold %) */
    uint8_t caps_mode;        /* DCHU _DSM 0x04/0x1E byte[0]: BAEE >> 1 */
    uint8_t caps_start;       /* DCHU _DSM 0x04/0x1E byte[1]: BSCP */
    uint8_t caps_stop;        /* DCHU _DSM 0x04/0x1E byte[2]: BTCP */
    uint8_t start_table[16];  /* Bytes 16..31: FCSC supported start thresholds */
    uint8_t stop_table[16];   /* Bytes 32..47: FCTC supported stop thresholds */
} AcerFlexiChargerDiag;

int acer_cpu_fan_rpm(AcerContext *ctx, int *rpm);
int acer_gpu_fan_rpm(AcerContext *ctx, int *rpm);
int acer_system_fan_rpm(AcerContext *ctx, int *rpm);
int acer_cpu_temperature(AcerContext *ctx, int *temperature);
int acer_gpu_temperature(AcerContext *ctx, int *temperature);
int acer_fan_max(AcerContext *ctx);
int acer_fan_auto(AcerContext *ctx);
int acer_flexicharger_read_diag(AcerContext *ctx, AcerFlexiChargerDiag *diag);

#ifdef __cplusplus
}
#endif

#endif
