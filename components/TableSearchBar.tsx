"use client";

import {
    Box,
    IconButton,
    InputAdornment,
    Paper,
    TextField,
    Typography,
} from "@mui/material";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import ClearRoundedIcon from "@mui/icons-material/ClearRounded";

interface TableSearchBarProps {
    displayedCount: number;
    totalFilteredCount: number;
    searchQuery: string;
    onSearchChange: (value: string) => void;
}

export default function TableSearchBar({
    displayedCount,
    totalFilteredCount,
    searchQuery,
    onSearchChange,
}: TableSearchBarProps) {
    return (
        <Paper
            variant="outlined"
            sx={{
                p: 2,
                mb: 3,
                borderRadius: 3,
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 2,
            }}
        >
            <Box>
                <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                    Danh sách bảng dữ liệu
                </Typography>
                <Typography variant="caption" color="text.secondary">
                    Hiển thị {displayedCount} / {totalFilteredCount} bảng
                </Typography>
            </Box>

            <TextField
                size="small"
                placeholder="Tìm kiếm theo tên bảng..."
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                sx={{ width: { xs: "100%", sm: 320 } }}
                slotProps={{
                    input: {
                        startAdornment: (
                            <InputAdornment position="start">
                                <SearchRoundedIcon fontSize="small" color="action" />
                            </InputAdornment>
                        ),
                        endAdornment: searchQuery ? (
                            <InputAdornment position="end">
                                <IconButton
                                    size="small"
                                    aria-label="Xóa từ khóa tìm kiếm"
                                    onClick={() => onSearchChange("")}
                                >
                                    <ClearRoundedIcon fontSize="small" />
                                </IconButton>
                            </InputAdornment>
                        ) : null,
                    },
                }}
            />
        </Paper>
    );
}