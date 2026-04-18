import { describe, it, expect } from 'vitest';
import { parseLinkedIn } from '@/import/linkedin-parser';

const sample = `João da Silva
Engenheiro de Software Sênior @ Acme
São Paulo, Brazil

Contact
joao.silva@example.com
+55 11 98765-4321
linkedin.com/in/joaosilva
github.com/joaosilva

Top Skills
TypeScript · React · PostgreSQL · AWS

Languages
Inglês (Fluente)
Português (Nativo)

Experience
Senior Software Engineer
Acme Corp
Mar 2022 - Present (2 yrs)
São Paulo, Brazil
Lidero uma equipe de 4 engenheiros trabalhando no backend da plataforma.

Software Engineer
Beta Labs
Jan 2020 - Feb 2022 (2 yrs 2 mos)
Remote
Backend em Node.js e PostgreSQL.

Education
Universidade de São Paulo
Bacharelado, Ciência da Computação
2015 - 2019

Certifications
AWS Solutions Architect - Amazon Web Services
Issued: Jun 2023`;

describe('parseLinkedIn', () => {
  const result = parseLinkedIn(sample);

  it('extrai email e linkedin com alta confiança', () => {
    expect(result.email?.value).toBe('joao.silva@example.com');
    expect(result.email!.score).toBeGreaterThan(0.9);
    expect(result.linkedIn?.value).toContain('linkedin.com/in/joaosilva');
    expect(result.github?.value).toContain('github.com/joaosilva');
  });

  it('detecta o nome do candidato', () => {
    expect(result.name?.value).toBe('João da Silva');
  });

  it('extrai skills separadas por · e ,', () => {
    expect(result.skills).toContain('TypeScript');
    expect(result.skills).toContain('React');
    expect(result.skills).toContain('PostgreSQL');
    expect(result.skills).toContain('AWS');
  });

  it('extrai experiências com datas parseadas', () => {
    expect(result.experiences).toHaveLength(2);
    const [first, second] = result.experiences;
    expect(first.role).toBe('Senior Software Engineer');
    expect(first.company).toBe('Acme Corp');
    expect(first.startDate).toBe('2022-03-01');
    expect(first.current).toBe(true);
    expect(second.role).toBe('Software Engineer');
    expect(second.company).toBe('Beta Labs');
    expect(second.startDate).toBe('2020-01-01');
    expect(second.endDate).toBe('2022-02-01');
    expect(second.current).toBe(false);
  });

  it('extrai educação', () => {
    expect(result.education).toHaveLength(1);
    expect(result.education[0].institution).toBe('Universidade de São Paulo');
    expect(result.education[0].degree).toBe('Bacharelado');
    expect(result.education[0].field).toBe('Ciência da Computação');
  });

  it('extrai idiomas com nível mapeado', () => {
    expect(result.languages.map((l) => l.name)).toContain('Inglês');
    expect(result.languages.find((l) => l.name === 'Inglês')?.level).toBe('fluente');
    expect(result.languages.find((l) => l.name === 'Português')?.level).toBe('nativo');
  });

  it('extrai certificações', () => {
    expect(result.certifications).toHaveLength(1);
    expect(result.certifications[0].name).toBe('AWS Solutions Architect');
    expect(result.certifications[0].issuer).toBe('Amazon Web Services');
  });

  it('retorna estrutura vazia para input vazio', () => {
    const empty = parseLinkedIn('');
    expect(empty.skills).toEqual([]);
    expect(empty.experiences).toEqual([]);
    expect(empty.warnings).toContain('Texto vazio');
  });
});
