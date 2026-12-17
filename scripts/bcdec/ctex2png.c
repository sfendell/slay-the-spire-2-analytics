#define BCDEC_STATIC
#define BCDEC_IMPLEMENTATION
#include "bcdec.h"

#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define STB_IMAGE_WRITE_IMPLEMENTATION
#include "stb_image_write.h"

/* Godot Image.Format values we need */
enum {
  FORMAT_RGBA8 = 5,
  FORMAT_BC1 = 17,
  FORMAT_BC3 = 19,
  FORMAT_BC7 = 22,
};

static int read_u32(const uint8_t *data, size_t len, size_t off, uint32_t *out) {
  if (off + 4 > len) return -1;
  memcpy(out, data + off, 4);
  return 0;
}

static int read_u16(const uint8_t *data, size_t len, size_t off, uint16_t *out) {
  if (off + 2 > len) return -1;
  memcpy(out, data + off, 2);
  return 0;
}

static void decode_bc_blocks(
  const uint8_t *src,
  size_t src_len,
  int width,
  int height,
  int format,
  uint8_t *rgba
) {
  const int blocks_x = (width + 3) / 4;
  const int blocks_y = (height + 3) / 4;
  const int block_bytes = (format == FORMAT_BC1) ? 8 : 16;
  const size_t need = (size_t)blocks_x * (size_t)blocks_y * (size_t)block_bytes;
  if (need > src_len) {
    fprintf(stderr, "truncated BC payload\n");
    exit(1);
  }

  uint8_t block_rgba[16 * 4];
  size_t src_off = 0;
  for (int by = 0; by < blocks_y; by++) {
    for (int bx = 0; bx < blocks_x; bx++) {
      memset(block_rgba, 0, sizeof(block_rgba));
      if (format == FORMAT_BC1) {
        bcdec_bc1(src + src_off, block_rgba, 16);
        src_off += 8;
      } else if (format == FORMAT_BC3) {
        bcdec_bc3(src + src_off, block_rgba, 16);
        src_off += 16;
      } else if (format == FORMAT_BC7) {
        bcdec_bc7(src + src_off, block_rgba, 16);
        src_off += 16;
      } else {
        fprintf(stderr, "unsupported BC format %d\n", format);
        exit(1);
      }

      for (int py = 0; py < 4; py++) {
        const int y = by * 4 + py;
        if (y >= height) continue;
        for (int px = 0; px < 4; px++) {
          const int x = bx * 4 + px;
          if (x >= width) continue;
          const int dst = (y * width + x) * 4;
          const int src_px = (py * 4 + px) * 4;
          rgba[dst + 0] = block_rgba[src_px + 0];
          rgba[dst + 1] = block_rgba[src_px + 1];
          rgba[dst + 2] = block_rgba[src_px + 2];
          rgba[dst + 3] = block_rgba[src_px + 3];
        }
      }
    }
  }
}

int main(int argc, char **argv) {
  if (argc != 3) {
    fprintf(stderr, "usage: ctex2png input.ctex output.png\n");
    return 2;
  }

  FILE *f = fopen(argv[1], "rb");
  if (!f) {
    perror(argv[1]);
    return 1;
  }
  fseek(f, 0, SEEK_END);
  long flen = ftell(f);
  fseek(f, 0, SEEK_SET);
  if (flen <= 0) {
    fprintf(stderr, "empty input\n");
    return 1;
  }
  uint8_t *data = (uint8_t *)malloc((size_t)flen);
  if (!data || fread(data, 1, (size_t)flen, f) != (size_t)flen) {
    perror("read");
    return 1;
  }
  fclose(f);

  const size_t len = (size_t)flen;
  if (len < 56 || memcmp(data, "GST2", 4) != 0) {
    fprintf(stderr, "not a GST2 ctex file\n");
    return 1;
  }

  uint32_t data_format = 0;
  if (read_u32(data, len, 36, &data_format) != 0) {
    fprintf(stderr, "truncated header\n");
    return 1;
  }

  uint8_t *out = NULL;
  int width = 0;
  int height = 0;
  int free_out = 0;

  if (data_format == 1 || data_format == 2) {
    uint32_t payload_size = 0;
    if (read_u32(data, len, 52, &payload_size) != 0 || 56 + payload_size > len) {
      fprintf(stderr, "truncated embedded image\n");
      return 1;
    }
    const uint8_t *payload = data + 56;
    if (data_format == 1) {
      /* Write embedded PNG bytes directly */
      FILE *outf = fopen(argv[2], "wb");
      if (!outf) {
        perror(argv[2]);
        return 1;
      }
      fwrite(payload, 1, payload_size, outf);
      fclose(outf);
      free(data);
      return 0;
    }
    /* WebP: stb_image_write can't read webp; pass through and let caller convert */
    FILE *outf = fopen(argv[2], "wb");
    if (!outf) {
      perror(argv[2]);
      return 1;
    }
    fwrite(payload, 1, payload_size, outf);
    fclose(outf);
    free(data);
    return 0;
  }

  uint16_t w16 = 0, h16 = 0;
  uint32_t image_format = 0;
  if (read_u16(data, len, 40, &w16) != 0 || read_u16(data, len, 42, &h16) != 0 ||
      read_u32(data, len, 48, &image_format) != 0) {
    fprintf(stderr, "truncated raw header\n");
    return 1;
  }
  width = w16;
  height = h16;
  const uint8_t *payload = data + 52;
  const size_t payload_len = len - 52;

  if (image_format == FORMAT_RGBA8) {
    const size_t need = (size_t)width * (size_t)height * 4u;
    if (need > payload_len) {
      fprintf(stderr, "truncated RGBA8 payload\n");
      return 1;
    }
    if (!stbi_write_png(argv[2], width, height, 4, payload, width * 4)) {
      fprintf(stderr, "failed to write png\n");
      return 1;
    }
    free(data);
    return 0;
  }

  if (image_format == FORMAT_BC1 || image_format == FORMAT_BC3 || image_format == FORMAT_BC7) {
    out = (uint8_t *)calloc((size_t)width * (size_t)height, 4u);
    if (!out) {
      fprintf(stderr, "oom\n");
      return 1;
    }
    free_out = 1;
    decode_bc_blocks(payload, payload_len, width, height, (int)image_format, out);
    if (!stbi_write_png(argv[2], width, height, 4, out, width * 4)) {
      fprintf(stderr, "failed to write png\n");
      return 1;
    }
    if (free_out) free(out);
    free(data);
    return 0;
  }

  fprintf(stderr, "unsupported image format %u (data_format=%u)\n", image_format, data_format);
  return 1;
}