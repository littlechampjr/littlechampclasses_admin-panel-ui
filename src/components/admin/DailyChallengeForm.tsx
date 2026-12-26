"use client";

import type { FC } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Alert,
  AutoComplete,
  Button,
  Card,
  DatePicker,
  Drawer,
  Form,
  Input,
  InputNumber,
  Radio,
  Select,
  Spin,
  Switch,
  Tooltip,
  Typography,
  type FormInstance,
  type FormListFieldData,
} from "antd";
import { DeleteOutlined, PlusOutlined } from "@ant-design/icons";
import type { Dayjs } from "dayjs";
import type { DailyRow, TestDoc, TestQuestion, TestUpsert } from "@/lib/api/learnApi";
import { DAILY_QUESTIONS, DEFAULT_INTRO, MAX_OPTIONS, MAX_QUESTIONS, shortId } from "@/lib/dailyChallenge";
import { GRADES, classesLabel, classesOverlap } from "@/lib/grades";
import { todayYmd, ymdToDay } from "@/lib/scheduleDay";
import { SUBJECT_SUGGESTIONS } from "@/lib/subjects";
import { LoadError, useAction, useLearnApi } from "./shared";

type OptionValue = { id?: string; text?: string };
type QuestionValue = {
  publicId?: string;
  sectionId?: string;
  marks?: number;
  text?: string;
  options: OptionValue[];
  correct?: number;
  explanation?: string;
};
type Values = {
  day: Dayjs;
  title: string;
  subject: string;
  grades: number[];
  durationMins: number;
  intro: string;
  isActive: boolean;
  questions: QuestionValue[];
};

const blankQuestion = (): QuestionValue => ({ options: [{}, {}, {}, {}], correct: 0 });

function docToValues(doc: TestDoc): Values {
  return {
    day: ymdToDay(doc.dailyOn ?? todayYmd()),
    title: doc.title,
    subject: doc.subject ?? "",
    grades: doc.grades ?? [],
    durationMins: doc.durationMins,
    intro: doc.generalInstructions ?? "",
    isActive: doc.isActive !== false,
    questions: doc.questions.map((q) => ({
      publicId: q.publicId,
      sectionId: q.sectionId,
      marks: q.marks,
      text: q.text,
      options: q.options.map((o) => ({ id: o.id, text: o.text })),
      correct: Math.max(
        0,
        q.options.findIndex((o) => o.id === q.correctOptionId),
      ),
      explanation: q.explanation ?? "",
    })),
  };
}

/** Builds the test the server stores, keeping the ids of existing questions and answers so past scores still line up. */
function valuesToUpsert(v: Values, doc: TestDoc | null): TestUpsert {
  const sectionId = doc?.sections[0]?.id ?? "main";
  // Existing questions keep their ids; new ones get q1, q2… unless already taken.
  const usedQuestionIds = new Set<string>(v.questions.map((q) => q.publicId).filter((id): id is string => Boolean(id)));
  const seen = new Set<string>();
  const questions: TestQuestion[] = v.questions.map((q, i) => {
    let publicId = q.publicId && !seen.has(q.publicId) ? q.publicId : `q${i + 1}`;
    if (publicId !== q.publicId && usedQuestionIds.has(publicId)) publicId = `q-${shortId()}`;
    seen.add(publicId);
    usedQuestionIds.add(publicId);
    const filled = q.options.map((o, i) => ({ ...o, i, text: (o.text ?? "").trim() })).filter((o) => o.text);
    const usedOptionIds = new Set(filled.map((o) => o.id).filter(Boolean));
    let next = 0;
    const freeLetter = () => {
      let id = String.fromCharCode(97 + next);
      while (usedOptionIds.has(id)) id = String.fromCharCode(97 + ++next);
      usedOptionIds.add(id);
      return id;
    };
    const options = filled.map((o) => ({ id: o.id || freeLetter(), text: o.text }));
    const correctIndex = filled.findIndex((o) => o.i === q.correct);
    return {
      publicId,
      sectionId: q.sectionId || sectionId,
      type: "single",
      text: (q.text ?? "").trim(),
      options,
      correctOptionId: options[correctIndex]!.id,
      marks: q.marks ?? 1,
      negativeMarks: 0,
      explanation: (q.explanation ?? "").trim(),
    };
  });
  const sections = doc?.sections.length ? doc.sections : [{ id: "main", title: "Questions", order: 0 }];
  const dailyOn = v.day.format("YYYY-MM-DD");
  return {
    slug: doc?.slug ?? `daily-${dailyOn}-${shortId()}`,
    title: v.title.trim(),
    courseIds: (doc?.courseIds ?? []).map(String),
    isActive: v.isActive,
    recommended: Boolean(doc?.recommended),
    kind: "daily",
    subject: v.subject.trim(),
    grades: v.grades ?? [],
    dailyOn,
    durationMins: v.durationMins,
    totalMarks: Math.max(1, questions.reduce((n, q) => n + q.marks, 0)),
    attemptsCount: doc?.attemptsCount ?? 0,
    generalInstructions: v.intro.trim(),
    testInstructions: doc?.testInstructions ?? "",
    sections: sections.map((s) => ({ id: s.id, title: s.title, order: s.order ?? 0 })),
    questions,
  };
}

/** Create or edit one Daily Challenge: the day, who it's for, and its questions. */
export function DailyChallengeForm({
  id,
  day,
  onClose,
}: {
  id: string | null;
  /** YYYY-MM-DD to start a new challenge on. */
  day?: string;
  onClose: () => void;
}) {
  const api = useLearnApi();
  const existing = useQuery({
    queryKey: ["admin", "daily", "doc", id],
    queryFn: () => api.test(id!),
    enabled: Boolean(id),
    staleTime: 0,
    gcTime: 0,
  });
  const doc = existing.data?.test ?? null;

  return (
    <Drawer open size={760} title={id ? "Edit Daily Challenge" : "New Daily Challenge"} onClose={onClose} destroyOnHidden>
      {id && !doc ? (
        existing.isError ? (
          <LoadError error={existing.error} />
        ) : (
          <Spin className="!block pt-20" />
        )
      ) : (
        <ChallengeFields doc={doc} day={day} onClose={onClose} />
      )}
    </Drawer>
  );
}

function ChallengeFields({
  doc,
  day,
  onClose,
}: {
  doc: TestDoc | null;
  day?: string;
  onClose: () => void;
}) {
  const api = useLearnApi();
  const action = useAction(["admin", "daily"]);
  const [form] = Form.useForm<Values>();
  const pickedDay = Form.useWatch("day", form) as Dayjs | undefined;
  const pickedGrades = (Form.useWatch("grades", form) as number[] | undefined) ?? [];
  const isActive = Form.useWatch("isActive", form) ?? true;
  const questionCount = (Form.useWatch("questions", form) as QuestionValue[] | undefined)?.length ?? DAILY_QUESTIONS;

  const initial: Values = doc
    ? docToValues(doc)
    : {
        day: ymdToDay(day ?? todayYmd()).add(day ? 0 : 1, "day"),
        title: "",
        subject: "",
        grades: [],
        durationMins: 5,
        intro: DEFAULT_INTRO,
        isActive: true,
        questions: Array.from({ length: DAILY_QUESTIONS }, blankQuestion),
      };

  const ymd = pickedDay?.format("YYYY-MM-DD");
  // Other challenges on the picked day, to warn about two for the same class.
  const sameDay = useQuery({
    queryKey: ["admin", "daily", "day", ymd],
    queryFn: () => api.dailyChallenges({ page: 1, limit: 100, dailyFrom: ymd, dailyTo: ymd }),
    enabled: Boolean(ymd),
  });
  const clashes = (sameDay.data?.items ?? []).filter(
    (o: DailyRow) => o.id !== doc?._id && o.isActive && isActive && o.dailyOn === ymd && classesOverlap(o.grades, pickedGrades),
  );
  const isPast = ymd !== undefined && ymd < todayYmd();

  function save() {
    // The whole store, not just the visible fields: question and answer ids ride along unseen.
    const v = form.getFieldsValue(true) as Values;
    const body = valuesToUpsert(v, doc);
    const when = v.day.format("ddd D MMM");
    action.mutate({
      run: () => (doc ? api.testReplace(doc._id, body) : api.testCreate(body)).then(onClose),
      done: !v.isActive ? "Saved. It stays off until you switch it on." : `Saved. Kids get it on ${when}.`,
    });
  }

  return (
    <Form<Values>
      form={form}
      layout="vertical"
      initialValues={initial}
      onFinish={save}
      onFinishFailed={({ errorFields }) => errorFields[0] && form.scrollToField(errorFields[0].name, { block: "center" })}
      scrollToFirstError={false}
    >
      <div className="grid grid-cols-1 gap-x-4 md:grid-cols-2">
        <Form.Item
          name="day"
          label="Day"
          extra="It opens at the start of this day (India time) and stays in the Fun Zone for two weeks."
          rules={[{ required: true, message: "Choose a day" }]}
        >
          <DatePicker format="ddd D MMM YYYY" className="w-full" allowClear={false} />
        </Form.Item>
        <Form.Item name="title" label="Title" rules={[{ required: true, whitespace: true, message: "Give it a title" }]}>
          <Input maxLength={200} placeholder="Number Ninja" />
        </Form.Item>
        <Form.Item name="subject" label="Subject" rules={[{ required: true, whitespace: true, message: "Choose a subject" }]}>
          <AutoComplete
            options={SUBJECT_SUGGESTIONS}
            placeholder="Maths"
            maxLength={80}
            filterOption={(input, o) => String(o?.value ?? "").toLowerCase().includes(input.toLowerCase())}
          />
        </Form.Item>
        <Form.Item name="grades" label="Classes" extra="Leave empty for every class.">
          <Select mode="multiple" allowClear options={GRADES} placeholder="All classes" maxTagCount="responsive" />
        </Form.Item>
        <Form.Item name="durationMins" label="Time limit (minutes)" rules={[{ required: true, message: "Set a time limit" }]}>
          <InputNumber min={1} max={60} precision={0} className="!w-full" />
        </Form.Item>
        <Form.Item name="isActive" label="Open to kids" valuePropName="checked" extra={isActive ? "On" : "Off: kids won't see it"}>
          <Switch />
        </Form.Item>
      </div>
      <Form.Item name="intro" label="Message before they start" rules={[{ max: 500 }]}>
        <Input maxLength={500} placeholder={DEFAULT_INTRO} />
      </Form.Item>

      {isPast ? (
        <Alert
          className="!mb-4"
          type="info"
          showIcon
          title="This day has already passed"
          description="Kids will find it among past challenges, not as today's."
        />
      ) : null}
      {clashes.length ? (
        <Alert
          className="!mb-4"
          type="warning"
          showIcon
          title={`Another challenge is on ${pickedDay!.format("ddd D MMM")} for the same class`}
          description={`${clashes.map((c) => `“${c.title}” (${classesLabel(c.grades)})`).join(", ")}. Kids only get one challenge as today's, so choose different classes or another day.`}
        />
      ) : null}

      <div className="mb-3 flex items-baseline justify-between">
        <Typography.Title level={5} className="!mb-0">
          Questions
        </Typography.Title>
        <Typography.Text type={questionCount === DAILY_QUESTIONS ? "secondary" : "warning"}>
          {questionCount} of {DAILY_QUESTIONS} recommended
        </Typography.Text>
      </div>
      <Form.List
        name="questions"
        rules={[
          {
            validator: (_, qs: QuestionValue[]) =>
              qs?.length ? Promise.resolve() : Promise.reject(new Error("Add at least one question")),
          },
        ]}
      >
        {(fields, { add, remove }, { errors }) => (
          <div className="space-y-3">
            {fields.map((field, i) => (
              <QuestionCard
                key={field.key}
                field={field}
                index={i}
                form={form}
                onRemove={fields.length > 1 ? () => remove(field.name) : undefined}
              />
            ))}
            <Form.ErrorList errors={errors} />
            {fields.length < MAX_QUESTIONS ? (
              <Button block type="dashed" icon={<PlusOutlined />} onClick={() => add(blankQuestion())}>
                Add a question
              </Button>
            ) : null}
          </div>
        )}
      </Form.List>

      <div className="sticky bottom-0 -mx-6 mt-6 flex justify-end gap-2 border-t border-slate-200 bg-white px-6 py-3">
        <Button onClick={onClose}>Cancel</Button>
        <Button type="primary" htmlType="submit" loading={action.isPending}>
          {doc ? "Save changes" : "Create challenge"}
        </Button>
      </div>
    </Form>
  );
}

function QuestionCard({
  field,
  index,
  form,
  onRemove,
}: {
  field: FormListFieldData;
  index: number;
  form: FormInstance<Values>;
  onRemove?: () => void;
}) {
  const correct = Form.useWatch(["questions", field.name, "correct"], form) as number | undefined;
  const optionsPath = ["questions", field.name, "options"] as ["questions", number, "options"];

  return (
    <Card
      size="small"
      title={`Question ${index + 1}`}
      extra={
        onRemove ? (
          <Tooltip title="Remove this question">
            <Button type="text" danger icon={<DeleteOutlined />} onClick={onRemove} aria-label={`Remove question ${index + 1}`} />
          </Tooltip>
        ) : null
      }
    >
      <Form.Item
        name={[field.name, "text"]}
        rules={[{ required: true, whitespace: true, message: "Write the question" }]}
        className="!mb-3"
      >
        <Input.TextArea autoSize={{ minRows: 1, maxRows: 4 }} maxLength={4000} placeholder="What is 7 × 8?" />
      </Form.Item>
      <Typography.Text type="secondary" className="mb-2 block text-xs">
        Answers · pick the right one
      </Typography.Text>
      <Form.List
        name={[field.name, "options"]}
        rules={[
          {
            validator: (_, opts: OptionValue[]) =>
              (opts ?? []).filter((o) => o?.text?.trim()).length >= 2
                ? Promise.resolve()
                : Promise.reject(new Error("Fill in at least two answers")),
          },
        ]}
      >
        {(opts, { add, remove }, { errors }) => (
          <div className="space-y-2">
            {opts.map((opt, j) => (
              <div key={opt.key} className="flex items-center gap-2">
                <Tooltip title="Right answer">
                  <Radio
                    checked={correct === j}
                    aria-label={`Answer ${j + 1} is right`}
                    onChange={() => {
                      form.setFieldValue(["questions", field.name, "correct"], j);
                      void form.validateFields([["questions", field.name, "correct"]]);
                    }}
                  />
                </Tooltip>
                <Form.Item name={[opt.name, "text"]} noStyle>
                  <Input
                    maxLength={2000}
                    placeholder={`Answer ${j + 1}`}
                    className={correct === j ? "!border-green-500" : undefined}
                  />
                </Form.Item>
                {opts.length > 2 ? (
                  <Button
                    type="text"
                    icon={<DeleteOutlined />}
                    aria-label={`Remove answer ${j + 1}`}
                    onClick={() => {
                      remove(opt.name);
                      const c = form.getFieldValue(["questions", field.name, "correct"]) as number;
                      if (c === j) form.setFieldValue(["questions", field.name, "correct"], 0);
                      else if (c > j) form.setFieldValue(["questions", field.name, "correct"], c - 1);
                    }}
                  />
                ) : null}
              </div>
            ))}
            <Form.ErrorList errors={errors} />
            {opts.length < MAX_OPTIONS ? (
              <Button type="link" size="small" className="!px-0" icon={<PlusOutlined />} onClick={() => add({})}>
                Add an answer
              </Button>
            ) : null}
          </div>
        )}
      </Form.List>
      <Form.Item
        name={[field.name, "correct"]}
        dependencies={[optionsPath]}
        className="!mb-2"
        rules={[
          {
            validator: (_, c: number | undefined) => {
              const opts = (form.getFieldValue(optionsPath) as OptionValue[] | undefined) ?? [];
              return c !== undefined && opts[c]?.text?.trim()
                ? Promise.resolve()
                : Promise.reject(new Error("Pick the right answer, and make sure it is filled in"));
            },
          },
        ]}
      >
        <HiddenValue />
      </Form.Item>
      <Form.Item name={[field.name, "explanation"]} className="!mb-0">
        <Input maxLength={8000} placeholder="Why it's right (shown after they answer, optional)" />
      </Form.Item>
    </Card>
  );
}

/** Holds a form value with nothing to show, so its Form.Item can still show an error. */
const HiddenValue: FC<{ value?: unknown }> = () => null;
