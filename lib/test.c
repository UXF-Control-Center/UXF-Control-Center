#include <stdio.h>
#include <string.h>

#include <acercontrol.h>
#include <telemetry.h>

static void print_table(const char *label, const uint8_t *table, size_t len)
{
    printf("%s:", label);
    for (size_t i = 0; i < len && table[i] != 0; i++) {
        printf(" %u%%", (unsigned)table[i]);
    }
    putchar('\n');
}

int main(int argc, char **argv)
{
    AcerContext *ctx = acer_open();

    if (!ctx) {
        puts("open failed");
        return 1;
    }

    char version[32];
    int hw;

    if (!acer_driver_version(ctx, version, sizeof(version)))
        printf("Driver: %s\n", version);

    if (!acer_driver_hardware_check(ctx, &hw))
        printf("Supported: %d\n", hw);

    if (argc > 1 && strcmp(argv[1], "--flexicharger") == 0) {
        AcerFlexiChargerDiag diag;
        int rc = acer_flexicharger_read_diag(ctx, &diag);
        if (rc < 0) {
            printf("FlexiCharger diag failed: %d (%s)\n", rc, strerror(-rc));
            acer_close(ctx);
            return 1;
        }
        printf("State (0x77): raw=0x%08x mode=%u start=%u%% stop=%u%%\n",
               diag.raw_state, diag.state_mode, diag.state_start, diag.state_stop);
        printf("Caps  (0x04/0x1E): mode=%u start=%u%% stop=%u%%\n",
               diag.caps_mode, diag.caps_start, diag.caps_stop);
        print_table("Start thresholds", diag.start_table, sizeof(diag.start_table));
        print_table("Stop  thresholds", diag.stop_table, sizeof(diag.stop_table));
    }

    acer_close(ctx);

    return 0;
}
