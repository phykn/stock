import { useRef } from "react";
import Accordion from "@mui/material/Accordion";
import AccordionDetails from "@mui/material/AccordionDetails";
import AccordionSummary from "@mui/material/AccordionSummary";
import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import Dialog from "@mui/material/Dialog";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import IconButton from "@mui/material/IconButton";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemAvatar from "@mui/material/ListItemAvatar";
import ListItemText from "@mui/material/ListItemText";
import Typography from "@mui/material/Typography";
import Close from "@mui/icons-material/Close";
import ExpandMore from "@mui/icons-material/ExpandMore";
import { CRITERIA } from "./parts.jsx";
import { criteriaTexts, excludedLines, footnote, howLines } from "./texts.js";

/** 별점을 어떻게 매겼는지. 첫 화면에서는 숨겨 두고 물음표 단추를 누르면 보여요. */
export default function HowDialog({ open, onClose, result, section }) {
  const excludedTitle = useRef(null);
  // "순위에서 뺀 ETF 보기"로 열었으면 그 대목이 바로 보이게 내려 줘요.
  const showSection = () => {
    if (section === "excluded") excludedTitle.current?.scrollIntoView?.({ block: "start" });
  };
  const texts = criteriaTexts(result);
  const excluded = excludedLines(result);
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="how-title" slotProps={{ transition: { onEntered: showSection } }}>
      <DialogTitle id="how-title" sx={{ pr: 7 }}>
        별점은 이렇게 매겼어요
      </DialogTitle>
      <IconButton aria-label="닫기" onClick={onClose} sx={{ position: "absolute", right: 12, top: 12 }}>
        <Close />
      </IconButton>
      <DialogContent dividers>
        <Typography variant="body2" sx={{ fontWeight: 700 }}>
          {footnote(result)}
        </Typography>
        <Typography variant="body2" color="textSecondary" sx={{ mt: 1 }}>
          아래 세 가지를 섞어 100점 만점으로 점수를 내요. 별 하나가 20점이고, 점수가 높은 순서로 줄을 세워요. 그래서 수익률 순서와 다를 수 있어요.
        </Typography>
        <List disablePadding sx={{ mt: 1 }}>
          {CRITERIA.map(({ key, Icon }) => (
            <ListItem key={key} disableGutters alignItems="flex-start">
              <ListItemAvatar sx={{ minWidth: 52 }}>
                <Avatar aria-hidden="true" sx={{ width: 40, height: 40, bgcolor: "action.hover", color: "text.secondary" }}>
                  <Icon />
                </Avatar>
              </ListItemAvatar>
              <ListItemText
                primary={
                  <>
                    <b>{texts[key].title}</b>{" "}
                    <Typography variant="caption" color="textSecondary" component="span" sx={{ whiteSpace: "nowrap" }}>
                      {texts[key].weight}
                    </Typography>
                  </>
                }
                secondary={texts[key].body}
              />
            </ListItem>
          ))}
        </List>
        {excluded.length > 0 && (
          <>
            <Typography variant="subtitle2" component="h3" ref={excludedTitle} sx={{ mt: 1, scrollMarginTop: 16 }}>
              순위에 넣지 않은 ETF
            </Typography>
            <Typography component="ul" variant="body2" color="textSecondary" sx={{ pl: 2.5, mt: 0.5 }}>
              {excluded.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </Typography>
          </>
        )}
        <Box sx={{ mt: 2.5 }}>
        <Accordion disableGutters variant="outlined" slotProps={{ heading: { component: "h3" } }} sx={{ "&&": { borderRadius: "16px" }, "&::before": { display: "none" } }}>
          <AccordionSummary expandIcon={<ExpandMore />}>
            <Typography variant="body2" sx={{ fontWeight: 700 }}>
              계산 방법 더 자세히
            </Typography>
          </AccordionSummary>
          <AccordionDetails>
            <Typography component="ul" variant="body2" color="textSecondary" sx={{ pl: 2.5, m: 0, "& li": { mb: 0.75 } }}>
              {howLines(result).map((line) => (
                <li key={line}>{line}</li>
              ))}
            </Typography>
          </AccordionDetails>
        </Accordion>
        </Box>
      </DialogContent>
    </Dialog>
  );
}
