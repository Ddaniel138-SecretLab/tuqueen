import { MenuProps, SxProps, Theme } from "@mui/material";

export const SOFT_CARD_SX: SxProps<Theme> = {
  p: { xs: 2, sm: 2.5 },
  borderRadius: 3.5,
  borderColor: "rgba(15, 23, 42, 0.08)",
  boxShadow: "0 1px 3px rgba(15, 23, 42, 0.04)",
};

export const SOFT_INPUT_SX: SxProps<Theme> = {
  "& .MuiOutlinedInput-root": {
    borderRadius: 2.5,
    bgcolor: "#f8fafc",
    transition: "background-color 0.15s ease, box-shadow 0.15s ease",
    "& fieldset": {
      borderColor: "rgba(15, 23, 42, 0.12)",
    },
    "&:hover": {
      bgcolor: "#f1f5f9",
    },
    "&:hover fieldset": {
      borderColor: "rgba(15, 23, 42, 0.24)",
    },
    "&.Mui-focused": {
      bgcolor: "#ffffff",
      boxShadow: "0 0 0 3px rgba(37, 99, 235, 0.12)",
    },
  },
};

export const SOFT_SELECT_MENU_PROPS: Partial<MenuProps> = {
  slotProps: {
    paper: {
      sx: {
        mt: 0.75,
        borderRadius: 2.5,
        border: "1px solid rgba(15, 23, 42, 0.08)",
        boxShadow: "0 12px 32px rgba(15, 23, 42, 0.10)",
        "& .MuiMenuItem-root": {
          borderRadius: 1.5,
          mx: 0.75,
          my: 0.25,
          fontSize: "0.875rem",
        },
      },
    },
  },
};

export const SEGMENTED_TABS_SX: SxProps<Theme> = {
  bgcolor: "#f1f5f9",
  p: 0.5,
  borderRadius: 3,
  minHeight: 44,
  "& .MuiTabs-indicator": {
    display: "none",
  },
  "& .MuiTab-root": {
    minHeight: 36,
    borderRadius: 2.5,
    textTransform: "none",
    fontWeight: 600,
    fontSize: { xs: "0.8125rem", sm: "0.875rem" },
    px: { xs: 1.5, sm: 2 },
    color: "text.secondary",
    transition: "all 0.15s ease",
    "&.Mui-selected": {
      bgcolor: "#ffffff",
      color: "primary.main",
      fontWeight: 700,
      boxShadow: "0 1px 3px rgba(15, 23, 42, 0.10)",
    },
  },
};
